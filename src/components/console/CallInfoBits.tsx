import { AlertTriangle, Pause, Phone, PhoneIncoming, PhoneOff } from 'lucide-react'
import { useToast } from '../ui/Toast'
import { Button } from '../ui/Button'
import { Tooltip } from '../ui/Overlays'
import { cn } from '../../lib/cn'
import type { CallInfo } from '../../lib/callstate'
import type { CallState } from '../../lib/live'

const STATE = {
  ringing: { label: 'Ringing', Icon: PhoneIncoming },
  answered: { label: 'Answered', Icon: Phone },
  held: { label: 'On hold', Icon: Pause },
  ended: { label: 'Ended', Icon: PhoneOff },
  failed: { label: 'Failed', Icon: AlertTriangle },
} as const

export const STATE_LABEL: Record<CallState, string> = {
  ringing: STATE.ringing.label,
  answered: STATE.answered.label,
  held: STATE.held.label,
  ended: STATE.ended.label,
  failed: STATE.failed.label,
}

const chip = 'inline-flex h-[22px] shrink-0 items-center gap-1 rounded-full border border-border bg-surface px-2 text-[11px] font-medium text-soft'

/** Telephony state from `call` events. Icon plus word, never colour alone. */
export function CallStateChip({ state }: { state: CallState }) {
  const { label, Icon } = STATE[state]
  return (
    <span className={chip}>
      <Icon aria-hidden className="size-3" strokeWidth={1.5} />
      <span className="sr-only">Line: </span>
      {label}
    </span>
  )
}

export function CallKindTag({ test, className }: { test: boolean; className?: string }) {
  return <span className={cn(chip, className)}>{test ? 'Test' : 'Live'}</span>
}

export function RecordedTag({ days }: { days: number | null }) {
  const text = days !== null ? `Recorded. Kept for ${days} days.` : 'Recorded. Kept as long as the control room policy says.'
  return (
    <Tooltip content={text}>
      <span tabIndex={0} aria-label={text} className={cn(chip, 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent')}>
        Recorded
      </span>
    </Tooltip>
  )
}

/** Masked number and location, from the dispatcher's real calls only. Copy puts the location text on the clipboard. */
export function CallerInfo({ info, className }: { info: CallInfo; className?: string }) {
  const { toast } = useToast()
  if (!info.number_masked && !info.location) return null
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(info.location ?? '')
      toast({ title: 'Location copied', tone: 'ok' })
    } catch {
      toast({ title: 'Could not copy the location', tone: 'warn' })
    }
  }
  return (
    <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] leading-5 text-soft', className)}>
      {info.number_masked ? (
        <span>
          <span className="text-faint">Caller </span>
          <span data-num className="font-mono">
            {info.number_masked}
          </span>
        </span>
      ) : null}
      {info.location ? (
        <>
          <span>
            <span className="text-faint">Location </span>
            {info.location}
            {info.accuracy_m !== null ? <span className="text-faint"> · within {info.accuracy_m} m</span> : null}
          </span>
          <Button size="sm" variant="ghost" onClick={() => void copy()}>
            Copy location
          </Button>
        </>
      ) : null}
    </div>
  )
}
