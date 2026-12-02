import * as React from 'react'
import { Download } from 'lucide-react'
import { api } from '../lib/api'
import { useAsync } from '../hooks/useAsync'
import { useRule } from '../hooks/useRule'
import { useAuth } from '../lib/auth'
import { csvBlob, reviewCsv, reviewRows, studyStats } from '../lib/studyExport'
import type { Level, ReviewAnswer, ReviewCase, ReviewDecision } from '../lib/types'
import { cn } from '../lib/cn'
import { Button } from '../components/ui/Button'
import { ACCENT_CARD, Card, CardHeader, EmptyState, Skeleton } from '../components/ui/Primitives'
import { useToast } from '../components/ui/Toast'
import { SuggestionCard } from '../components/console/SuggestionCard'
import { Transcript } from '../components/console/Transcript'
import { LevelSelector } from '../components/console/LevelSelector'

const SAVED_LABEL: Record<ReviewDecision, string> = {
  accept: 'Accepted',
  override: 'Overridden',
  handed_off: 'Levelled after hand-off',
}

/**
 * Reviewer study. Frozen assistant cards in a fixed order, shown blind: no ground truth,
 * no system name, no audio condition, no model version. A hand-off card cannot
 * be accepted; the reviewer picks a level and it is recorded as `handed_off`.
 */
export default function Review() {
  const { session } = useAuth()
  const { toast } = useToast()
  const state = useAsync(() => api.getReviewQueue(), [])
  const [index, setIndex] = React.useState(0)
  const [answers, setAnswers] = React.useState<Record<string, ReviewAnswer>>({})
  const [finished, setFinished] = React.useState(false)

  const reviewerId = session?.user ?? ''
  const cases = React.useMemo(() => [...(state.data ?? [])].sort((a, b) => a.order - b.order), [state.data])
  const current = cases[index]
  const answeredCount = Object.keys(answers).length

  const save = (a: ReviewAnswer) => {
    const next = { ...answers, [a.case_id]: a }
    setAnswers(next)
    const after = cases.findIndex((c, i) => i > index && !next[c.id])
    const first = cases.findIndex((c) => !next[c.id])
    if (after !== -1) setIndex(after)
    else if (first !== -1) setIndex(first)
    else setFinished(true)
  }

  const download = () => {
    const rows = reviewRows(reviewerId, cases, answers)
    if (rows.length === 0) {
      toast({ tone: 'info', title: 'Nothing to export yet', detail: 'Answer a card first.' })
      return
    }
    const blob = csvBlob(reviewCsv(rows))
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `review-${reviewerId.replace(/[^\w-]+/g, '_')}-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[30px] leading-[36px] font-semibold tracking-[-0.02em] text-text">Reviewer study</h1>
          <p className="mt-1 text-[13px] text-soft">
            Blinded evaluation of assistant suggestions on standardized call cases.
          </p>
          <p className="mt-0.5 font-mono text-[11.5px] text-faint">Reviewer: {reviewerId}</p>
        </div>
        <Button size="sm" variant="secondary" icon={<Download strokeWidth={1.5} />} onClick={download}>
          Export CSV
        </Button>
      </div>

      {state.status === 'loading' ? (
        <Card className="mt-5 p-5">
          <Skeleton className="h-[420px]" />
        </Card>
      ) : cases.length === 0 ? (
        <Card className="mt-5">
          <EmptyState title="No cards" body="The study queue is empty." />
        </Card>
      ) : finished ? (
        <Finish answers={Object.values(answers)} onExport={download} onBack={() => { setFinished(false); setIndex(0) }} />
      ) : current ? (
        <>
          <Card className="mt-5 px-5 py-3.5 shadow-[var(--shadow-card)]">
            <div className="flex items-center justify-between text-[12px] text-soft">
              <span data-num className="font-mono font-medium text-text">
                Card {index + 1} of {cases.length}
              </span>
              <span data-num className="font-mono text-faint">
                {answeredCount} answered
              </span>
            </div>
            <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-2" aria-hidden>
              <div
                className="h-full rounded-full bg-accent transition-[width] duration-[var(--dur-base)]"
                style={{ width: `${(answeredCount / cases.length) * 100}%` }}
              />
            </div>
          </Card>
          <CaseCard key={current.id} c={current} existing={answers[current.id]} onSave={save} />
          <div className="mt-4 flex justify-between">
            <Button size="sm" variant="ghost" onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0}>
              Previous
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setIndex((i) => Math.min(cases.length - 1, i + 1))} disabled={index + 1 >= cases.length}>
              Next
            </Button>
          </div>
        </>
      ) : null}
    </div>
  )
}

function CaseCard({ c, existing, onSave }: { c: ReviewCase; existing?: ReviewAnswer; onSave: (a: ReviewAnswer) => void }) {
  const s = c.suggestion
  const rule = useRule(s.rule_id)
  const bannerRef = React.useRef<HTMLDivElement>(null)
  const started = React.useRef(0)
  const [override, setOverride] = React.useState(false)
  const [level, setLevel] = React.useState<Level | null>(null)
  const [note, setNote] = React.useState('')

  React.useEffect(() => {
    started.current = performance.now()
  }, [])

  const submit = (decision: ReviewDecision, reviewer_level: Level, text: string) =>
    onSave({ case_id: c.id, decision, reviewer_level, note: text.trim(), ms: performance.now() - started.current })

  return (
    <Card className="mt-4 overflow-hidden">
      <div className="grid grid-cols-1 lg:grid-cols-[3fr_2fr]">
        <div className="relative flex max-h-[360px] min-h-[320px] flex-col border-b border-border lg:max-h-none lg:border-b-0 lg:border-r">
          <div className="flex min-h-0 flex-1 flex-col lg:absolute lg:inset-0">
            <Transcript lines={c.transcript} phrases={s.red_flag_phrases} />
          </div>
        </div>
        <div className="flex flex-col">
          <SuggestionCard suggestion={s} rule={rule} takeover={false} bannerRef={bannerRef} />
          <div className="mt-auto flex flex-col gap-3 border-t border-border bg-surface-2 p-4">
            {existing ? (
              <p role="status" className="text-[12px] text-soft">
                Saved: {SAVED_LABEL[existing.decision]}, level {existing.reviewer_level}
              </p>
            ) : null}

            {s.handoff ? (
              <>
                <LevelSelector value={level} suggested={null} onPick={setLevel} />
                <NoteField value={note} onChange={setNote} />
                <Button variant="primary" disabled={!level} onClick={() => level && submit('handed_off', level, note)}>
                  Save and next
                </Button>
              </>
            ) : (
              <>
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" onClick={() => s.level && submit('accept', s.level, '')}>
                    Accept {s.level}
                  </Button>
                  <Button variant="secondary" aria-expanded={override} onClick={() => setOverride((o) => !o)}>
                    Override
                  </Button>
                </div>
                {override ? (
                  <>
                    <LevelSelector value={level} suggested={s.level} onPick={setLevel} />
                    <NoteField value={note} onChange={setNote} />
                    <Button
                      variant="primary"
                      disabled={!level || level === s.level}
                      onClick={() => level && submit('override', level, note)}
                    >
                      Save override
                    </Button>
                  </>
                ) : null}
              </>
            )}
          </div>
        </div>
      </div>
    </Card>
  )
}

function NoteField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label className="block text-[12px] text-soft">
      Note (optional)
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="mt-1 h-9 w-full rounded-[10px] border border-border bg-surface px-2.5 text-[13px] text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      />
    </label>
  )
}

function Finish({ answers, onExport, onBack }: { answers: ReviewAnswer[]; onExport: () => void; onBack: () => void }) {
  const st = studyStats(answers)
  return (
    <Card className={cn('mt-5 overflow-hidden', ACCENT_CARD)}>
      <CardHeader title="Set complete" />
      <div className="p-5">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ['Answered suggestions', String(st.answered)],
          ['Overrides', String(st.overrides)],
          ['Override rate', st.rate == null ? '—' : `${Math.round(st.rate * 100)}%`],
          ['Hand-offs levelled', String(st.handoffs)],
        ].map(([label, value]) => (
          <div key={label} className="rounded-[10px] border border-border bg-surface-2 px-4 py-3">
            <dt className="text-[12px] leading-4 text-soft">{label}</dt>
            <dd data-num className="mt-1 font-mono text-[22px] leading-7 font-medium text-text">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 max-w-[60ch] text-[13px] leading-5 text-soft">
        Red-flag cases are hand-offs, so the override rate covers answered cases only.
      </p>
      <div className="mt-4 flex gap-2">
        <Button variant="primary" icon={<Download strokeWidth={1.5} />} onClick={onExport}>
          Export CSV
        </Button>
        <Button variant="secondary" onClick={onBack}>
          Review cards
        </Button>
      </div>
      </div>
    </Card>
  )
}
