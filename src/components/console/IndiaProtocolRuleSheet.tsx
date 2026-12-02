import { cn } from '../../lib/cn'
import type { IndiaProtocolRule, IndiaProtocolSource } from '../../lib/types'
import { LevelPill } from '../ui/Pills'
import { Dialog } from '../ui/Overlays'
import { Button } from '../ui/Button'

export function IndiaProtocolRuleSheet({
  rule,
  open,
  onOpenChange,
}: {
  rule: IndiaProtocolRule
  open: boolean
  onOpenChange: (value: boolean) => void
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={rule.title}
      description="India protocol KB draft. Not clinically validated and not for call use."
      width={720}
      footer={
        <Button variant="secondary" onClick={() => onOpenChange(false)}>
          Close
        </Button>
      }
    >
      <div className="rounded-[8px] border border-[var(--warn-line)] bg-[var(--warn-tint)] px-3 py-2 text-[12px] leading-5 text-warn">
        Draft review material only. Do not use for real calls or caller instructions. Source reuse terms are not confirmed.
      </div>
      <p className="mt-3 flex flex-wrap items-center gap-2 font-mono text-[12px] text-soft">
        {rule.rule_id}
        <LevelPill level={rule.level} />
        <span className="font-sans">{rule.complaint}</span>
        <span className="rounded-full border border-border px-2 py-0.5">{rule.version}</span>
      </p>

      <dl className="mt-3 grid grid-cols-[132px_1fr] gap-x-3 gap-y-2 border-t border-border pt-3 text-[13px] leading-[22px]">
        <Row label="Region" value={rule.region} />
        <Row label="Conditions" value={rule.conditions.join(' · ')} />
        <Row label="Conditions logic" value={rule.conditions_logic} />
        <Row label="Key questions" value={rule.key_questions.join(' · ')} />
        <Row label="Red flags" value={rule.red_flags.join(' · ') || 'None listed'} />
        <Row label="Response" value={rule.response} />
        <Row label="NAS category" value={rule.nas_category} />
        <Row label="Level basis" value={`${rule.level_tier.basis} (NAS tier ${rule.level_tier.nas_tier})`} />
        <Row label="Within-tier note" value={rule.level_within_tier} />
        <Row label="Reviewed by" value={rule.reviewed_by ?? 'Not clinically validated'} muted={!rule.reviewed_by} />
      </dl>

      <section className="mt-4 border-t border-border pt-3">
        <h3 className="text-[13px] font-semibold text-text">Primary source and reuse status</h3>
        <SourceLine source={rule.protocol_source} />
      </section>

      <section className="mt-4 border-t border-border pt-3">
        <h3 className="text-[13px] font-semibold text-text">Evidence by page</h3>
        <ul className="mt-2 space-y-2">
          {rule.evidence.map((item, index) => (
            <li key={`${item.doc_id}-${item.page}-${index}`} className="rounded-[7px] bg-surface-2 p-3 text-[12px] leading-5 text-soft">
              <p className="font-medium text-text">{item.source.title} · {item.section}, p. {item.page}</p>
              <p className="mt-1">Supports: {item.supports.join(', ')}</p>
              <p>{item.summary}</p>
              <SourceLine source={item.source} compact />
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-4 border-t border-border pt-3">
        <h3 className="text-[13px] font-semibold text-text">Pre-arrival draft instructions</h3>
        {rule.pre_arrival_details.length ? (
          <ul className="mt-2 space-y-3">
            {rule.pre_arrival_details.map((instruction) => (
              <li key={instruction.pai_id} className="rounded-[7px] bg-surface-2 p-3 text-[12px] leading-5 text-soft">
                <p className="font-mono font-semibold text-text">{instruction.pai_id}</p>
                <p className="mt-1">Applies when: {instruction.applies_when}</p>
                {instruction.steps.length ? (
                  <ol className="mt-2 list-decimal space-y-1 pl-5">
                    {instruction.steps.map((step) => <li key={step}>{step}</li>)}
                  </ol>
                ) : <p className="mt-2">No caller steps supplied.</p>}
                {instruction.todo.length ? <TodoList items={instruction.todo} /> : null}
                <SourceLine source={instruction.source} compact />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[12px] text-soft">No pre-arrival set is linked to this rule.</p>
        )}
      </section>

      {rule.todo.length ? (
        <section className="mt-4 border-t border-border pt-3">
          <h3 className="text-[13px] font-semibold text-text">Open review items</h3>
          <TodoList items={rule.todo} />
        </section>
      ) : null}
    </Dialog>
  )
}

function SourceLine({ source, compact = false }: { source: IndiaProtocolSource; compact?: boolean }) {
  return (
    <div className={cn('mt-1 text-[12px] leading-5 text-soft', compact && 'mt-1')}>
      <p>{source.publisher} · {source.doc_id} · {source.section}, p. {source.page}</p>
      <p>Reuse terms: <span className="font-medium text-warn">{source.licence_status}</span> · verification: {source.verification}</p>
      {source.licence_notes ? <p>{source.licence_notes}</p> : null}
      {source.verification_note ? <p>{source.verification_note}</p> : null}
      {source.usable_for ? <p>Use: {source.usable_for}</p> : null}
      {source.notes ? <p>{source.notes}</p> : null}
      {source.url ? (
        <a className="break-all text-accent underline underline-offset-2" href={source.url} target="_blank" rel="noreferrer">
          Open source document
        </a>
      ) : null}
    </div>
  )
}

function TodoList({ items }: { items: string[] }) {
  return (
    <ul className="mt-2 list-disc space-y-1 pl-5 text-[12px] leading-5 text-warn">
      {items.map((item, index) => <li key={`${index}-${item}`}>{item}</li>)}
    </ul>
  )
}

function Row({ label, value, muted = false }: { label: string; value: string; muted?: boolean }) {
  return (
    <>
      <dt className="text-faint">{label}</dt>
      <dd className={cn('text-text', muted && 'text-warn')}>{value || 'Not supplied'}</dd>
    </>
  )
}

