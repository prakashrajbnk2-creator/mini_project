import * as React from 'react'
import { api } from '../../lib/api'
import { useAuth } from '../../lib/auth'
import { canSeeCallEvents, clearCalls, publishCallEvent, type Viewer } from '../../lib/callstate'
import { liveUrl, type CallEvent, type HealthKind } from '../../lib/live'
import { clearHealth, MOCK_HEALTH_EVENT, publishHealth, setReconnecting } from '../../lib/audiohealth'
import { isNewSequence, reconnectDelay } from '../../lib/resilience'

/** Mock only: a page script can send a call event with `window.dispatchEvent(new CustomEvent('ta:call-event', { detail }))`. */
export const MOCK_CALL_EVENT = 'ta:call-event'

/** Feeds the call-state store for every console page. Renders nothing. */
export function CallEventListener() {
  const { session } = useAuth()
  const role = session?.role
  const mode = session?.deployment_mode

  React.useEffect(() => {
    if (!role || !mode) return
    const viewer: Viewer = { role, mode }
    if (!canSeeCallEvents(viewer)) return
    const onEvent = (ev: CallEvent) => publishCallEvent(ev, viewer)

    if (api.isMock) {
      const h = (e: Event) => onEvent((e as CustomEvent<CallEvent>).detail)
      const hh = (e: Event) => {
        const d = (e as CustomEvent<{ kind: HealthKind | 'reconnecting'; active: boolean }>).detail
        if (d.kind === 'reconnecting') setReconnecting(d.active)
        else publishHealth(d.kind, d.active)
      }
      window.addEventListener(MOCK_CALL_EVENT, h)
      window.addEventListener(MOCK_HEALTH_EVENT, hh)
      return () => {
        window.removeEventListener(MOCK_CALL_EVENT, h)
        window.removeEventListener(MOCK_HEALTH_EVENT, hh)
        clearCalls()
        clearHealth()
      }
    }

    // Keep the cursor in memory only. The backend replays events after it on reconnect.
    let sock: WebSocket | null = null
    let retry: number | undefined
    let closed = false
    let retryAttempt = 0
    let lastSeq: number | undefined
    const scheduleReconnect = () => {
      if (closed || retry !== undefined) return
      setReconnecting(true)
      retry = window.setTimeout(() => {
        retry = undefined
        connect()
      }, reconnectDelay(retryAttempt++))
    }
    const connect = () => {
      if (closed) return
      try {
        sock = new WebSocket(liveUrl('main', 'viewer', lastSeq))
      } catch {
        scheduleReconnect()
        return
      }
      const current = sock
      current.onopen = () => {
        retryAttempt = 0
        setReconnecting(false)
      }
      current.onmessage = (m) => {
        if (typeof m.data !== 'string') return
        try {
          const ev = JSON.parse(m.data) as { seq?: unknown; type?: string }
          if (!isNewSequence(ev.seq, lastSeq ?? -1)) return
          lastSeq = ev.seq
          if (ev.type === 'call') onEvent(ev as CallEvent)
        } catch {
          /* ignore a malformed event */
        }
      }
      current.onclose = () => {
        if (sock === current) sock = null
        if (!closed) scheduleReconnect()
      }
    }
    connect()
    return () => {
      closed = true
      window.clearTimeout(retry)
      sock?.close()
      setReconnecting(false)
      clearHealth()
      clearCalls()
    }
  }, [role, mode])

  return null
}
