import { cn } from '../../lib/cn'
import type { Rule } from '../../lib/types'
import { LevelPill } from '../ui/Pills'
import { Dialog } from '../ui/Overlays'
import { Button } from '../ui/Button'

/** The rule record, opened from "View rule" on the call screen. */
export function RuleSheet({
  rule,
  open,
  onOpenChange,
}: {
  rule: Rule
  open: boolean
  onOpenChange: (v: boolean) => void
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={rule.title}
      width={520}
      footer={
        <Button variant="secondary" onClick={() => onOpenChange(false)}>
          Close
        </Button>
      }
    >
      <p className="flex flex-wrap items-center gap-2 font-mono text-[12px] text-soft">
        {rule.rule_id}
        <LevelPill level={rule.level} />
        <span className="font-sans">{rule.complaint}</span>
      </p>
      <p className="mt-3 text-[13px] leading-[22px] text-soft">{rule.paraphrase}</p>
      <dl className="mt-4 grid grid-cols-[132px_1fr] gap-x-3 gap-y-2 border-t border-border pt-3 text-[13px] leading-[22px]">
        <Row label="Conditions" value={rule.conditions.join(' · ')} />
        <Row label="Key questions" value={rule.key_questions.join(' · ')} />
        <Row label="Red flags (always hand off)" value={rule.red_flags.join(' · ')} />
        <Row label="Response" value={rule.response} />
        <Row label="Pre-arrival" value={rule.pre_arrival} />
        <Row label="Source" value={rule.source} />
        <Row label="Reviewed by" value={rule.reviewed_by ?? 'Not clinically validated'} muted={!rule.reviewed_by} />
      </dl>
    </Dialog>
  )
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <>
      <dt className="text-faint">{label}</dt>
      <dd className={cn('text-text', muted && 'text-soft')}>{value}</dd>
    </>
  )
}
