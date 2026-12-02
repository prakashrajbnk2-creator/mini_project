import * as React from 'react'
import { AlertTriangle } from 'lucide-react'
import { api } from '../../lib/api'
import {
  AGREEMENT_LABEL,
  MARK_LABEL,
  NOTE_MAX,
  agreementOf,
  canSaveReview,
  type ReviewDraft,
} from '../../lib/field'
import { newIdempotencyKey } from '../../lib/suggestion'
import { cn } from '../../lib/cn'
import type { FieldCall, FieldMark, FieldReview } from '../../lib/types'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Overlays'
import { LevelPill, ReasonPill } from '../ui/Pills'
import { LevelSelector } from './LevelSelector'

const MARKS: FieldMark[] = ['appropriate', 'not_appropriate']

/**
 * One redacted call. A clinician records their own level, a note and a mark. A researcher sees the same
 * facts and no form. Save failure keeps the draft and the idempotency key, so Retry is not a second review.
 */
export function FieldDetail({
  call,
  clinicianId,
  canReview,
  onClose,
  onSaved,
}: {
  call: FieldCall | null
  clinicianId: string
  canReview: boolean
  onClose: () => void
  onSaved: (callId: string, review: FieldReview) => void
}) {
  return (
    <Dialog
      open={call !== null}
      onOpenChange={(v) => {
        if (!v) onClose()
      }}
      title={call ? `Call ${call.id}` : 'Call'}
      width={540}
    >
      {call ? <Body key={call.id} call={call} clinicianId={clinicianId} canReview={canReview} onClose={onClose} onSaved={onSaved} /> : null}
    </Dialog>
  )
}

function Body({
  call,
  clinicianId,
  canReview,
  onClose,
  onSaved,
}: {
  call: FieldCall
  clinicianId: string
  canReview: boolean
  onClose: () => void
  onSaved: (callId: string, review: FieldReview) => void
}) {
  const [draft, setDraft] = React.useState<ReviewDraft>({
    level: call.review?.level ?? null,
    mark: call.review?.mark ?? null,
    note: call.review?.note ?? '',
  })
  const [status, setStatus] = React.useState<'idle' | 'saving' | 'failed'>('idle')
  const [opened] = React.useState(() => performance.now())
  // One key for this form. A retry resends it; only a new form gets a new one.
  const key = React.useRef(newIdempotencyKey())
  // Measured once, at the first save, so a retry sends the same payload.
  const spent = React.useRef<number | null>(null)
  const agreement = agreementOf(call)

  const save = async () => {
    if (!draft.level || !draft.mark) return
    setStatus('saving')
    spent.current ??= performance.now() - opened
    try {
      const review = await api.saveFieldReview({
        call_id: call.id,
        clinician_id: clinicianId,
        level: draft.level,
        mark: draft.mark,
        note: draft.note.trim(),
        ms: spent.current,
        idempotency_key: key.current,
      })
      onSaved(call.id, review)
      onClose()
    } catch {
      setStatus('failed')
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-[132px_1fr] gap-x-3 gap-y-2 text-[13px] leading-[22px]">
        <Row label="Date" value={<span data-num className="font-mono">{call.date}</span>} />
        <Row label="Complaint" value={call.complaint ? call.complaint.charAt(0).toUpperCase() + call.complaint.slice(1) : 'Not classified'} />
        <Row
          label="Suggested"
          value={
            call.suggested_level ? (
              <span className="flex flex-wrap items-center gap-2">
                <LevelPill level={call.suggested_level} />
                {call.suggested_rule_id ? <span className="font-mono text-[12px] text-soft">{call.suggested_rule_id}</span> : null}
              </span>
            ) : (
              <span className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-warn">
                  <AlertTriangle aria-hidden className="size-3.5" strokeWidth={1.5} />
                  Hand-off
                </span>
                {call.reason_codes.map((r) => (
                  <ReasonPill key={r} reason={r} />
                ))}
              </span>
            )
          }
        />
        <Row label="Dispatcher" value={<LevelPill level={call.dispatcher_level} />} />
        <Row label="Agreement" value={AGREEMENT_LABEL[agreement]} />
        <Row label="Severe miss" value={call.severe_miss ? <span className="font-semibold text-danger">Yes</span> : 'No'} />
      </dl>

      {canReview ? (
        <div className="flex flex-col gap-3 border-t border-border pt-4">
          <LevelSelector value={draft.level} suggested={call.suggested_level} lockSuggested={false} onPick={(level) => setDraft((d) => ({ ...d, level }))} />
          <div role="radiogroup" aria-label="Mark" className="grid grid-cols-2 gap-1.5">
            {MARKS.map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={draft.mark === m}
                onClick={() => setDraft((d) => ({ ...d, mark: m }))}
                className={cn(
                  'h-9 rounded-[10px] border px-2 text-[13px] font-medium transition-colors duration-[var(--dur-fast)]',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
                  draft.mark === m ? 'border-accent bg-[var(--accent-tint)] text-text' : 'border-border bg-surface text-soft hover:border-border-strong hover:bg-surface-2',
                )}
              >
                {MARK_LABEL[m]}
              </button>
            ))}
          </div>
          <label className="block text-[12px] text-soft">
            Note (optional)
            <textarea
              value={draft.note}
              maxLength={NOTE_MAX}
              rows={3}
              onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
              className="mt-1 w-full resize-y rounded-[10px] border border-border bg-surface px-2.5 py-2 text-[13px] leading-5 text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            />
          </label>
          {status === 'failed' ? (
            <p role="alert" className="text-[12px] leading-4 text-danger">
              Failed. Nothing was saved.
            </p>
          ) : null}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button variant="primary" disabled={!canSaveReview(draft)} loading={status === 'saving'} loadingLabel="Saving" onClick={() => void save()}>
              {status === 'failed' ? 'Retry' : 'Save review'}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex justify-end border-t border-border pt-4">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      )}
    </div>
  )
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <>
      <dt className="text-faint">{label}</dt>
      <dd className="text-text">{value}</dd>
    </>
  )
}
