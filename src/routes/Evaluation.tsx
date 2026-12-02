import * as React from 'react'
import { BarChart3, ChevronRight, FlaskConical, GitCompareArrows } from 'lucide-react'
import { api } from '../lib/api'
import { useAsync } from '../hooks/useAsync'
import type { Level, NoiseLevel, SystemId, SystemMetrics } from '../lib/types'
import { SYSTEM_INFO, SYSTEM_ORDER } from '../lib/systems'
import { isSevereMiss, triageDirection } from '../lib/levels'
import { useEvaluationStale } from '../lib/stale'
import { cn } from '../lib/cn'
import { Button } from '../components/ui/Button'
import { SegmentedControl } from '../components/ui/Controls'
import { LevelTag } from '../components/ui/Pills'
import { Card, CardHeader, EmptyState, Skeleton } from '../components/ui/Primitives'
import { RiskCoverage } from '../components/console/RiskCoverage'
import type { CaseAnswer, CaseRow } from '../lib/fixtures/cases'

type Split = 'test' | 'dev' | 'calibration'
type Audio = 'both' | 'clean' | 'noisy'

const SPLIT_LABEL: Record<Split, string> = { test: 'Test', dev: 'Dev', calibration: 'Calibration' }

type Format = 'pct' | 'int' | 'dec3' | 'pts'

interface Row {
  label: string
  value: (m: SystemMetrics) => number | null
  format: Format
  /** Systems for which the metric does not apply. Shown as n/a. */
  notFor?: SystemId[]
  /** Renders the "list cases" link in the row header. */
  severe?: boolean
}

const GROUPS: { title: string; rows: Row[] }[] = [
  {
    title: 'Headline',
    rows: [
      { label: 'Coverage', value: (m) => m.coverage, format: 'pct' },
      { label: 'Accuracy', value: (m) => m.accuracy, format: 'pct' },
    ],
  },
  {
    title: 'Safety',
    rows: [
      { label: 'Under-triage rate', value: (m) => m.under_triage_rate, format: 'pct' },
      { label: 'Over-triage rate', value: (m) => m.over_triage_rate, format: 'pct' },
      { label: 'Severe-miss count', value: (m) => m.severe_miss_count, format: 'int', severe: true },
    ],
  },
  { title: 'Calibration', rows: [{ label: 'ECE', value: (m) => m.ece, format: 'dec3' }] },
  {
    title: 'Escalation (positive: gold needs a human, or gold D or E)',
    rows: [
      { label: 'Precision', value: (m) => m.escalation_precision, format: 'pct' },
      { label: 'Recall', value: (m) => m.escalation_recall, format: 'pct' },
    ],
  },
  {
    title: 'Citations',
    rows: [
      { label: 'Citation validity', value: (m) => m.citation_validity, format: 'pct', notFor: ['B0', 'B1'] },
      { label: 'Hallucination rate', value: (m) => m.hallucination_rate, format: 'pct', notFor: ['B0', 'B1'] },
    ],
  },
  {
    title: 'Robustness',
    rows: [
      { label: 'Accuracy, clean', value: (m) => m.clean_accuracy, format: 'pct' },
      { label: 'Accuracy, noisy', value: (m) => m.noisy_accuracy, format: 'pct' },
      {
        label: 'Drop, clean to noisy',
        value: (m) => (m.clean_accuracy == null || m.noisy_accuracy == null ? null : m.clean_accuracy - m.noisy_accuracy),
        format: 'pts',
      },
    ],
  },
  {
    title: 'Study',
    rows: [{ label: 'Override rate', value: (m) => m.override_rate, format: 'pct', notFor: ['B0', 'B1', 'B2'] }],
  },
]

const NOISE_LEVELS: NoiseLevel[] = [1, 2, 3]

function fmt(v: number, f: Format): string {
  if (f === 'pct') return `${Math.round(v * 100)}%`
  if (f === 'pts') return `${(v * 100).toFixed(1)} pts`
  if (f === 'dec3') return v.toFixed(3)
  return Math.round(v).toLocaleString()
}

export default function Evaluation() {
  const [split, setSplit] = React.useState<Split>('test')
  const [audio, setAudio] = React.useState<Audio>('both')
  const [casesOpen, setCasesOpen] = React.useState(false)
  const [severeOnly, setSevereOnly] = React.useState(false)
  const [nonce, setNonce] = React.useState(0)
  const stale = useEvaluationStale()
  const state = useAsync(() => api.getEvaluation({ split, noise: audio }), [split, audio, nonce])
  const curves = useAsync(
    () =>
      Promise.all(
        SYSTEM_ORDER.map(async (system) => ({ system, points: await api.getRiskCoverage(system) })),
      ),
    [split, audio],
  )

  const byId = new Map((state.data?.systems ?? []).map((s) => [s.system, s]))
  const pending = SYSTEM_ORDER.filter((id) => !byId.get(id)?.available)

  const listSevere = () => {
    setSevereOnly(true)
    setCasesOpen(true)
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[30px] leading-[36px] font-semibold tracking-[-0.02em] text-text">Evaluation</h1>
          <p className="mt-1 text-[13px] text-soft">
            Benchmark performance, probability calibration, citation validity, and acoustic robustness.
          </p>
          <div className="mt-2 flex flex-wrap gap-2 text-[12px] text-soft">
            {SYSTEM_ORDER.map((s) => (
              <span key={s} className="inline-flex items-center gap-1.5 rounded-[6px] border border-border bg-surface-2 px-2 py-0.5 font-mono text-[11px]">
                <span className={cn('font-semibold', s === 'B3' ? 'text-accent' : 'text-text')}>{s}</span>
                <span className="font-sans text-faint">{SYSTEM_INFO[s].name}</span>
              </span>
            ))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            label="Split"
            value={split}
            onChange={setSplit}
            options={(Object.keys(SPLIT_LABEL) as Split[]).map((v) => ({ value: v, label: SPLIT_LABEL[v] }))}
          />
          <SegmentedControl
            label="Audio"
            value={audio}
            onChange={setAudio}
            options={[
              { value: 'both', label: 'Both' },
              { value: 'clean', label: 'Clean' },
              { value: 'noisy', label: 'Noisy' },
            ]}
          />
        </div>
      </div>

      {stale ? (
        <p
          role="status"
          className="mt-4 flex items-center gap-2 rounded-[10px] border border-[var(--warn-line)] bg-[var(--warn-tint)] px-4 py-2.5 text-[13px] text-warn"
        >
          Costs changed after the last run. Re-run before quoting these numbers.
        </p>
      ) : null}

      <Card className="mt-5 overflow-hidden">
        <CardHeader
          icon={<GitCompareArrows />}
          title="System comparison"
          aside={
            <span className="inline-flex h-6 items-center gap-1.5 rounded-[999px] border border-border bg-surface-2 px-2.5 text-[11px] text-soft">
              <FlaskConical aria-hidden className="size-3" strokeWidth={1.5} />
              {SPLIT_LABEL[split]} split · {audio === 'both' ? 'clean + noisy' : audio}
            </span>
          }
        />
        {state.status === 'loading' ? (
          <div className="p-5">
            <Skeleton className="h-[320px]" />
          </div>
        ) : state.status === 'error' ? (
          <EmptyState
            title="Results did not load"
            body="Nothing was estimated in its place."
            action={
              <Button size="sm" variant="secondary" onClick={() => setNonce((n) => n + 1)}>
                Retry
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto quiet-scroll">
            <table className="w-full min-w-[560px] border-collapse text-left">
              <caption className="sr-only">Evaluation metrics per system, {SPLIT_LABEL[split]} split</caption>
              <thead>
                <tr className="border-b border-border bg-surface-2/60">
                  <th scope="col" className="h-9 px-4 text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">
                    Metric
                  </th>
                  {SYSTEM_ORDER.map((s) => (
                    <th
                      key={s}
                      scope="col"
                      className={cn('h-9 px-4 font-mono text-[12px] font-semibold', s === 'B3' ? 'text-accent' : 'text-soft')}
                    >
                      {s}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {GROUPS.map((g) => (
                  <React.Fragment key={g.title}>
                    <tr className="border-t border-border bg-surface-2/70">
                      <th
                        scope="rowgroup"
                        colSpan={SYSTEM_ORDER.length + 1}
                        className="h-8 px-4 text-[11px] font-semibold uppercase tracking-[0.06em] text-faint"
                      >
                        {g.title}
                      </th>
                    </tr>
                    {g.rows.map((r) => (
                      <tr key={r.label} className="h-[40px] border-t border-border">
                        <th scope="row" className="px-4 text-[13px] font-normal text-text">
                          {r.label}
                          {r.severe ? (
                            <button
                              type="button"
                              onClick={listSevere}
                              className="ml-2 text-[12px] text-accent underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                            >
                              list cases
                            </button>
                          ) : null}
                        </th>
                        {SYSTEM_ORDER.map((s) => (
                          <Cell key={s} row={r} system={s} metrics={byId.get(s)} />
                        ))}
                      </tr>
                    ))}
                    {g.title === 'Robustness'
                      ? NOISE_LEVELS.map((n) => {
                          const wer = state.data?.wer_by_noise[n] ?? null
                          return (
                            <tr key={`wer-${n}`} className="h-[40px] border-t border-border">
                              <th scope="row" className="px-4 text-[13px] font-normal text-text">
                                WER, noise level {n}
                              </th>
                              <td colSpan={SYSTEM_ORDER.length} className={cn('px-4 font-mono text-[12px]', wer == null ? 'text-faint' : 'text-text')} data-num>
                                {wer == null ? '—' : `${(wer * 100).toFixed(1)}%`}
                              </td>
                            </tr>
                          )
                        })
                      : null}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {state.status === 'ready' && pending.length > 0 ? (
          <p className="border-t border-border px-4 py-2.5 text-[12px] text-soft">
            Not scored yet: {pending.join(', ')}. Each fills when the backend scores the {SPLIT_LABEL[split]} split.
          </p>
        ) : null}
      </Card>

      <Card className="mt-4 overflow-hidden">
        <CardHeader icon={<BarChart3 />} title="Risk–coverage" />
        <div className="p-5">
          {curves.status === 'ready' && curves.data.some((c) => c.points.length > 0) ? (
            <RiskCoverage series={curves.data} />
          ) : (
            <p className="text-[13px] text-soft">No curve yet. It needs a scored split.</p>
          )}
        </div>
      </Card>

      <details
        className="group mt-4 overflow-hidden rounded-[10px] border border-border bg-surface"
        open={casesOpen}
        onToggle={(e) => setCasesOpen((e.currentTarget as HTMLDetailsElement).open)}
      >
        <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-3 text-[16px] leading-6 font-semibold text-text focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
          <ChevronRight aria-hidden className="size-4 text-accent transition-transform duration-[var(--dur-fast)] group-open:rotate-90" strokeWidth={1.75} />
          Case-level comparison
        </summary>
        {casesOpen ? <CaseLevel severeOnly={severeOnly} onSevereOnly={setSevereOnly} /> : null}
      </details>
    </div>
  )
}

function Cell({ row, system, metrics }: { row: Row; system: SystemId; metrics: SystemMetrics | undefined }) {
  if (row.notFor?.includes(system)) {
    return <td className="px-4 font-mono text-[12px] text-faint">n/a</td>
  }
  const v = metrics?.available ? row.value(metrics) : null
  return (
    <td data-num className={cn('px-4 font-mono text-[12px]', v == null ? 'text-faint' : 'text-text')}>
      {v == null ? '—' : fmt(v, row.format)}
    </td>
  )
}

function CaseLevel({ severeOnly, onSevereOnly }: { severeOnly: boolean; onSevereOnly: (v: boolean) => void }) {
  const state = useAsync(() => api.getCaseComparison(), [])
  const all = state.data ?? []
  const rows = severeOnly
    ? all.filter((r) => Object.values(r.answers).some((a) => a?.level && isSevereMiss(a.level, r.gold_level)))
    : all

  return (
    <div className="border-t border-border">
      <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
        <p className="text-[12px] text-soft">Fixture calls, not a scored split. B0 to B2 have not been run.</p>
        <label className="flex items-center gap-2 text-[12px] text-soft">
          <input type="checkbox" checked={severeOnly} onChange={(e) => onSevereOnly(e.target.checked)} />
          Severe misses only
        </label>
      </div>
      {state.status === 'loading' ? (
        <div className="px-5 pb-5">
          <Skeleton className="h-[120px]" />
        </div>
      ) : rows.length === 0 ? (
        <p className="px-5 pb-4 text-[13px] text-soft">
          {severeOnly ? 'No severe misses in these calls.' : 'No cases.'}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left">
            <caption className="sr-only">Answers of each system against the gold level, per call</caption>
            <thead>
              <tr className="bg-surface-2">
                {['Call', 'Audio', 'Gold', ...SYSTEM_ORDER].map((h) => (
                  <th key={h} scope="col" className="h-8 px-4 text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <CaseRowView key={r.id} row={r} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function CaseRowView({ row }: { row: CaseRow }) {
  return (
    <tr className="h-[44px] border-t border-border">
      <th scope="row" className="px-4 text-left font-normal">
        <span className="font-mono text-[12px] text-text">{row.id}</span>
        <span className="ml-2 text-[11px] text-faint">{row.complaint ?? 'Not classified'}</span>
      </th>
      <td className="px-4 text-[12px] text-soft">{row.channel === 'noisy' ? 'Noisy' : 'Clean'}</td>
      <td className="px-4">
        <LevelTag level={row.gold_level} />
      </td>
      {SYSTEM_ORDER.map((s) => (
        <td key={s} className="px-4">
          <AnswerCell answer={row.answers[s]} gold={row.gold_level} />
        </td>
      ))}
    </tr>
  )
}

function AnswerCell({ answer, gold }: { answer: CaseAnswer | null; gold: Level }) {
  if (!answer) return <span className="text-[12px] text-faint">—</span>
  if (answer.handoff || !answer.level) return <span className="text-[12px] text-soft">Hand-off</span>
  const dir = triageDirection(answer.level, gold)
  const severe = isSevereMiss(answer.level, gold)
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px]">
      <LevelTag level={answer.level} />
      <span className={cn(dir === 'under' ? 'text-danger' : dir === 'over' ? 'text-warn' : 'text-soft')}>
        {dir === 'match' ? 'Match' : dir === 'under' ? 'Under' : 'Over'}
        {severe ? ', severe' : ''}
      </span>
    </span>
  )
}
