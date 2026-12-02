import * as React from 'react'
import { PhoneIncoming } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ringingCalls, useCallInfos } from '../../lib/callstate'
import { clockLabel } from '../../lib/replay'
import { startRing, stopRing, useRingSound } from '../../lib/ring'
import { Button } from '../ui/Button'
import { CallKindTag } from './CallInfoBits'

function useNow(active: boolean) {
  const [now, setNow] = React.useState(() => Date.now())
  React.useEffect(() => {
    if (!active) return
    setNow(Date.now())
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [active])
  return now
}

/**
 * Shown on every console page while a call is ringing. The wrapper is always mounted so a screen reader
 * announces each arrival (assertive); the ticking time is hidden from it so it is not read every second.
 */
export function IncomingCallBanner() {
  const all = useCallInfos()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const soundOn = useRingSound()
  // The call's own page already shows its state, so it does not announce itself again.
  const ringing = ringingCalls(all).filter((c) => pathname !== `/console/calls/${c.call_id}`)
  const now = useNow(ringing.length > 0)

  const anyRinging = ringing.length > 0
  React.useEffect(() => {
    if (!(anyRinging && soundOn)) return
    startRing()
    return stopRing
  }, [anyRinging, soundOn])

  return (
    <div role="alert" aria-live="assertive" aria-atomic="false" className="sticky top-14 z-40 empty:hidden">
      {ringing.map((c) => (
        <div
          key={c.call_id}
          className="border-b border-[var(--accent-line)] bg-[color-mix(in_srgb,var(--accent-tint)_70%,var(--bg))] backdrop-blur-[10px]"
        >
          <div className="mx-auto flex w-full max-w-[1440px] flex-wrap items-center gap-x-3 gap-y-2 px-5 py-2">
            <PhoneIncoming aria-hidden className="size-4 shrink-0 text-accent" strokeWidth={1.5} />
            <p className="text-[13px] font-medium text-text">Incoming call</p>
            <CallKindTag test={c.test_call} />
            <span aria-hidden data-num className="font-mono text-[12px] tabular-nums text-soft">
              Ringing {clockLabel(Math.max(0, Math.floor((now - (c.ringing_since ?? now)) / 1000)))}
            </span>
            <Button size="sm" variant="primary" className="ml-auto" onClick={() => navigate(`/console/calls/${encodeURIComponent(c.call_id)}`)}>
              Open
            </Button>
          </div>
        </div>
      ))}
    </div>
  )
}
