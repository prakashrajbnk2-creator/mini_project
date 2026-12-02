import { Mic, Square, Smartphone } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { bridgeAvailable } from '../lib/mode'
import { useLiveCall } from '../hooks/useLiveCall'
import { NOISE_LABEL } from '../lib/live'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Primitives'
import { cn } from '../lib/cn'

/** Open this page on the phone (same Wi-Fi as the PC). Put the call on speaker and tap Start. */
export default function Bridge() {
  const { status, session } = useAuth()
  if (status === 'loading') return null
  if (!bridgeAvailable(session?.deployment_mode)) return <NotAvailable signedIn={session !== null} />
  return <BridgePage />
}

function NotAvailable({ signedIn }: { signedIn: boolean }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-4 bg-bg p-6 text-text">
      <div className="rounded-[12px] border border-border bg-surface p-6 shadow-[var(--shadow-card)]">
        <h1 className="text-[20px] font-semibold text-text">Not available</h1>
        <p className="mt-2 text-[13px] leading-relaxed text-soft">
          The phone bridge is available only in test deployment mode.
        </p>
        {signedIn ? null : (
          <Link to="/signin" className="mt-4 inline-block text-[13px] font-medium text-accent underline underline-offset-2">
            Sign in to console
          </Link>
        )}
      </div>
    </main>
  )
}

function BridgePage() {
  const live = useLiveCall('main', 'source')
  const meter = Math.max(0, Math.min(100, ((live.capture.dbfs + 60) / 60) * 100))
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center bg-bg p-5 text-text">
      <Card className="p-6 shadow-[var(--shadow-pop)]">
        <div className="flex items-center justify-between border-b border-border pb-4">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-[8px] border border-border bg-surface-2 text-accent">
              <Smartphone aria-hidden className="size-4" />
            </span>
            <div>
              <h1 className="text-[18px] font-semibold tracking-[-0.01em] text-text">Phone bridge</h1>
              <p className="text-[11px] text-soft">Remote audio ingestion source</p>
            </div>
          </div>
          <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em]', live.active ? 'border border-[var(--danger-line)] bg-[var(--danger-tint)] text-danger' : 'border border-border bg-surface-2 text-faint')}>
            <span className={cn('size-1.5 rounded-full', live.active ? 'breathing-dot bg-danger' : 'bg-faint')} aria-hidden />
            {live.active ? 'Streaming' : 'Idle'}
          </span>
        </div>

        <p className="mt-4 text-[13px] leading-relaxed text-soft">
          Put the call on speaker, keep this page open, and tap Start. The audio goes to the dispatcher console on the PC only.
        </p>

        <div className="mt-6 flex flex-col gap-4">
          {live.active ? (
            <Button variant="destructive" size="lg" full icon={<Square strokeWidth={1.5} />} onClick={live.stop}>
              Stop
            </Button>
          ) : (
            <Button variant="primary" size="lg" full icon={<Mic strokeWidth={1.5} />} onClick={() => void live.start()}>
              Start
            </Button>
          )}

          {/* Audio input level meter */}
          <div className="rounded-[10px] border border-border bg-surface-2/60 p-3.5">
            <div className="flex items-center justify-between text-[11px] font-medium">
              <span className="text-soft">Input level</span>
              <span data-num className="font-mono text-faint">{Math.round(live.capture.dbfs)} dBFS</span>
            </div>
            <div
              role="meter"
              aria-label="Input level"
              aria-valuemin={-60}
              aria-valuemax={0}
              aria-valuenow={Math.round(live.capture.dbfs)}
              className="mt-2 h-2.5 overflow-hidden rounded-full bg-surface border border-border"
            >
              <div
                className={cn('h-full transition-all duration-[var(--dur-fast)]', live.active ? 'bg-accent' : 'bg-faint/40')}
                style={{ width: `${meter}%` }}
              />
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[11px]">
              <span className="text-faint">Acoustic profile</span>
              <span className="font-medium text-text">{NOISE_LABEL[live.noise.level]}</span>
            </div>
          </div>
        </div>

        {live.capture.error ? (
          <p role="alert" className="mt-4 rounded-[8px] border border-[var(--warn-line)] bg-[var(--warn-tint)] p-2.5 text-[12px] leading-relaxed text-warn">
            {live.capture.error}
          </p>
        ) : null}

        {live.link === 'error' ? (
          <p role="alert" className="mt-4 rounded-[8px] border border-[var(--warn-line)] bg-[var(--warn-tint)] p-2.5 text-[12px] leading-relaxed text-warn">
            Cannot reach the PC. Check the address and that the backend is running.
          </p>
        ) : null}
      </Card>
    </main>
  )
}
