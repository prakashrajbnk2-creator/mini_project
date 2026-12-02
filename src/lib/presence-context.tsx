import * as React from 'react'
import { api, presenceSocketUrl } from './api'
import { reconnectDelay } from './resilience'
import type { PresenceMember, PresenceStatus, Session } from './types'
import { useCallInfos } from './callstate'

interface PresenceValue {
  status: PresenceStatus
  members: PresenceMember[]
  connected: boolean
  refresh: () => Promise<void>
  setManualStatus: (status: 'automatic' | 'away') => Promise<void>
}

const PresenceContext = React.createContext<PresenceValue | null>(null)

function memberKey(user: string) {
  return user.trim().toLocaleLowerCase()
}

function mergeMember(current: PresenceMember[], incoming: PresenceMember): PresenceMember[] {
  const existing = current.find((member) => member.staff_id === incoming.staff_id)
  if (existing && existing.revision > incoming.revision) return current
  return [...current.filter((member) => member.staff_id !== incoming.staff_id), incoming].sort((a, b) =>
    a.display_name.localeCompare(b.display_name),
  )
}

export function PresenceProvider({ session, children }: { session: Session | null; children: React.ReactNode }) {
  const [members, setMembers] = React.useState<PresenceMember[]>([])
  const [status, setStatus] = React.useState<PresenceStatus>(() => session ? 'online' : 'offline')
  const [connected, setConnected] = React.useState(false)
  const calls = useCallInfos()
  const activeCall = calls.some((call) => !['ended', 'failed'].includes(call.state))
  const activeCallRef = React.useRef(false)
  React.useEffect(() => { activeCallRef.current = activeCall }, [activeCall])
  const ownId = session ? memberKey(session.user) : ''
  const refresh = React.useCallback(async () => {
    if (!session) return
    const roster = await api.getPresence(session.user, session.role)
    setMembers(roster.members)
    setStatus(roster.current_status)
  }, [session])

  React.useEffect(() => {
    if (!session) return

    let mounted = true
    let socket: WebSocket | null = null
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined
    let heartbeatTimer: ReturnType<typeof setInterval> | undefined
    let reconnectAttempt = 0
    let lastActivity = Date.now()

    const applyStatus = (next: PresenceStatus) => {
      if (!mounted) return
      setStatus(next)
      setMembers((current) => {
        const own = current.find((member) => member.staff_id === ownId)
        if (!own || own.status === next) return current
        return mergeMember(current, { ...own, status: next })
      })
    }
    const onActivity = () => { lastActivity = Date.now() }
    const onMessage = (event: MessageEvent<string>) => {
      try {
        const message = JSON.parse(event.data) as {
          type?: string
          members?: PresenceMember[]
          current_status?: PresenceStatus
          member?: PresenceMember
        }
        if (message.type === 'presence_snapshot' && Array.isArray(message.members)) {
          setMembers(message.members)
          if (message.current_status) applyStatus(message.current_status)
        } else if (message.type === 'presence_resync') {
          socket?.close()
        } else if (message.type === 'presence_update' && message.member) {
          setMembers((current) => mergeMember(current, message.member!))
          if (message.member.staff_id === ownId) applyStatus(message.member.status)
        }
      } catch {
        // Ignore malformed frames; the next server snapshot restores the roster.
      }
    }

    const connect = () => {
      if (!mounted) return
      try {
        socket = new WebSocket(presenceSocketUrl())
        socket.onopen = () => {
          reconnectAttempt = 0
          setConnected(true)
        }
        socket.onmessage = onMessage
        socket.onerror = () => socket?.close()
        socket.onclose = () => {
          setConnected(false)
          if (!mounted) return
          reconnectTimer = setTimeout(() => {
            reconnectAttempt += 1
            connect()
          }, reconnectDelay(reconnectAttempt))
        }
      } catch {
        reconnectTimer = setTimeout(() => {
          reconnectAttempt += 1
          connect()
        }, reconnectDelay(reconnectAttempt))
      }
    }

    const sendHeartbeat = () => {
      const active = activeCallRef.current || Date.now() - lastActivity < 5 * 60_000
      void api.heartbeatPresence(active).then((result) => applyStatus(result.status)).catch(() => {})
    }

    if (api.isMock) {
      void api.getPresence(session.user, session.role).then((roster) => {
        if (mounted) {
          setMembers(roster.members)
          setStatus(roster.current_status)
          setConnected(true)
        }
      }).catch(() => {})
    } else {
      connect()
    }
    sendHeartbeat()
    heartbeatTimer = setInterval(sendHeartbeat, 30_000)
    window.addEventListener('pointerdown', onActivity, { passive: true })
    window.addEventListener('keydown', onActivity)
    window.addEventListener('touchstart', onActivity, { passive: true })

    return () => {
      mounted = false
      if (reconnectTimer) clearTimeout(reconnectTimer)
      if (heartbeatTimer) clearInterval(heartbeatTimer)
      window.removeEventListener('pointerdown', onActivity)
      window.removeEventListener('keydown', onActivity)
      window.removeEventListener('touchstart', onActivity)
      socket?.close()
    }
  }, [ownId, session])

  const setManualStatus = React.useCallback(async (next: 'automatic' | 'away') => {
    const result = await api.setPresence(next)
    setStatus(result.status)
    setMembers((current) => {
      const own = current.find((member) => member.staff_id === ownId)
      if (!own) return current
      return mergeMember(current, { ...own, status: result.status })
    })
  }, [ownId])

  const value = React.useMemo(
    () => ({ status, members, connected, refresh, setManualStatus }),
    [status, members, connected, refresh, setManualStatus],
  )
  return <PresenceContext.Provider value={value}>{children}</PresenceContext.Provider>
}

export function usePresence() {
  const value = React.useContext(PresenceContext)
  if (!value) throw new Error('usePresence must be used inside PresenceProvider')
  return value
}
