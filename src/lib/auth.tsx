import * as React from 'react'
import { api, ApiError } from './api'
import { clearCalls } from './callstate'
import type { Role } from './roles'
import type { Session } from './types'
import { PresenceProvider } from './presence-context'

/* The session belongs to the server. This provider asks for it on load, posts to sign in and
   deletes it to sign out. Nothing here, or anywhere else in the browser, decides a role or a mode. */

export type AuthStatus = 'loading' | 'ready' | 'error'

interface AuthValue {
  status: AuthStatus
  session: Session | null
  /** Resolves with the session the server created. Rejects with an ApiError the form can show. */
  signIn: (user: string, role: Role) => Promise<Session>
  signOut: () => Promise<void>
  retry: () => void
}

const AuthContext = React.createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = React.useState<AuthStatus>('loading')
  const [session, setSession] = React.useState<Session | null>(null)
  const [attempt, setAttempt] = React.useState(0)

  React.useEffect(() => {
    let live = true
    api.getSession().then(
      (s) => {
        if (!live) return
        setSession(s)
        setStatus('ready')
      },
      (err: unknown) => {
        if (!live) return
        // 401 means nobody is signed in. Anything else means the server could not say.
        if (err instanceof ApiError && err.status === 401) {
          setSession(null)
          setStatus('ready')
        } else setStatus('error')
      },
    )
    return () => {
      live = false
    }
  }, [attempt])

  const signIn = React.useCallback(async (user: string, role: Role) => {
    const next = await api.signIn(user.trim(), role)
    setSession(next)
    setStatus('ready')
    return next
  }, [])

  const signOut = React.useCallback(async () => {
    // The local state clears even when the request fails: the person asked to leave.
    try {
      await api.signOut()
    } catch {
      /* the server cookie expires on its own */
    }
    clearCalls()
    setSession(null)
  }, [])

  const retry = React.useCallback(() => {
    setStatus('loading')
    setAttempt((n) => n + 1)
  }, [])

  const value = React.useMemo(() => ({ status, session, signIn, signOut, retry }), [status, session, signIn, signOut, retry])
  return (
    <AuthContext.Provider value={value}>
      <PresenceProvider key={session ? `signed-in:${session.user}` : 'signed-out'} session={session}>
        {children}
      </PresenceProvider>
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = React.useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
