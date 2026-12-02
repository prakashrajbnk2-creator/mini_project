import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { ConsoleTopBar } from '../components/console/ConsoleTopBar'
import { IdleGuard } from '../components/console/IdleGuard'
import { IncomingCallBanner } from '../components/console/IncomingCallBanner'
import { SimNotice } from '../components/ui/Logo'
import { Button } from '../components/ui/Button'
import { ToastProvider } from '../components/ui/Toast'
import { TooltipProvider } from '../components/ui/Overlays'
import { useAuth } from '../lib/auth'
import { canOpen, homeFor } from '../lib/roles'

/** Shell for every signed-in screen. Sends anyone without a session, or without access to the path, elsewhere. */
export default function ConsoleLayout() {
  const { status, session, retry } = useAuth()
  const { pathname } = useLocation()

  if (status === 'loading') {
    return (
      <div className="grid min-h-screen place-items-center bg-bg">
        <p className="text-[13px] text-soft" role="status">
          Loading…
        </p>
      </div>
    )
  }
  if (status === 'error') {
    return (
      <div className="grid min-h-screen place-items-center bg-bg p-6">
        <div role="alert" className="max-w-sm text-center">
          <p className="text-[14px] font-medium text-text">The console could not reach the server.</p>
          <p className="mt-1 text-[13px] text-soft">Nothing was changed. Try again.</p>
          <Button className="mt-4" onClick={retry}>
            Retry
          </Button>
        </div>
      </div>
    )
  }
  if (!session) return <Navigate to="/signin" replace />
  if (!canOpen(session.role, pathname)) return <Navigate to={homeFor(session.role)} replace />

  return (
    <ToastProvider>
      <TooltipProvider>
        <div className="min-h-screen bg-bg">
          <ConsoleTopBar />
          <IncomingCallBanner />
          <main className="mx-auto w-full max-w-[1440px] px-5 pb-16 pt-6">
            <Outlet />
            <footer className="mt-10 border-t border-border pt-4">
              <SimNotice mode={session.deployment_mode} />
            </footer>
          </main>
          <IdleGuard />
        </div>
      </TooltipProvider>
    </ToastProvider>
  )
}
