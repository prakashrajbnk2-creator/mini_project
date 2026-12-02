import * as React from 'react'
import { Grid3x3, RotateCcw, Save, Sigma, SlidersHorizontal } from 'lucide-react'
import { api } from '../lib/api'
import { useAsync } from '../hooks/useAsync'
import type { CostMatrix, Level } from '../lib/types'
import { DEFAULT_COST_MATRIX } from '../lib/types'
import { LEVELS, triageDirection } from '../lib/levels'
import { expectedCosts } from '../lib/costs'
import { markEvaluationStale } from '../lib/stale'
import { mock } from '../lib/api'
import { cn } from '../lib/cn'
import { Button } from '../components/ui/Button'
import { LevelTag } from '../components/ui/Pills'
import { Card, CardHeader, Skeleton } from '../components/ui/Primitives'
import { SectionBusy } from '../components/ui/Loading'
import { useToast } from '../components/ui/Toast'

/**
 * Cost matrix + abstain threshold. The plan's decision rule lives here:
 * the expected cost of each level is Σ_j p_j C_jk, and if the cheapest one is
 * still above the threshold the system hands the call to a human.
 */
export default function Costs() {
  const state = useAsync(() => api.getCostMatrix(), [])

  if (state.status === 'loading') {
    return (
      <div>
        <h1 className="text-[32px] leading-[38px] font-semibold tracking-[-0.02em] text-text">Costs</h1>
        <Card className="mt-5 p-5">
          <Skeleton className="h-[280px]" />
        </Card>
        <SectionBusy label="Loading cost matrix…" />
      </div>
    )
  }

  return (
    <CostsForm
      key={state.data ? 'loaded' : 'default'}
      initialMatrix={state.data?.matrix ?? DEFAULT_COST_MATRIX}
      initialThreshold={state.data?.abstain_threshold ?? 1.5}
    />
  )
}

function CostsForm({
  initialMatrix,
  initialThreshold,
}: {
  initialMatrix: CostMatrix
  initialThreshold: number
}) {
  const { toast } = useToast()
  const [matrix, setMatrix] = React.useState<CostMatrix>(initialMatrix)
  const [threshold, setThreshold] = React.useState(initialThreshold)
  const [dirty, setDirty] = React.useState(false)
  const [saving, setSaving] = React.useState(false)

  /** Any edit changes what B3 would answer, so the evaluation numbers no longer match. */
  const touch = () => {
    setDirty(true)
    markEvaluationStale()
  }

  const setCell = (trueLevel: Level, pred: Level, raw: string) => {
    const v = Math.max(0, Math.min(50, Number(raw) || 0))
    setMatrix((m) => ({ ...m, [trueLevel]: { ...m[trueLevel], [pred]: v } }))
    touch()
  }

  const reset = () => {
    setMatrix(DEFAULT_COST_MATRIX)
    setThreshold(1.5)
    touch()
  }

  const save = async () => {
    setSaving(true)
    await api.saveCostMatrix({ matrix, abstain_threshold: threshold })
    setSaving(false)
    setDirty(false)
    toast({ tone: 'ok', title: 'Cost settings saved', detail: 'Re-run the evaluation before quoting numbers.' })
  }

  // A worked example on a real suggestion, so the arithmetic is visible.
  const exampleCall = mock.calls.find((c) => c.suggestion?.system === 'B3' && !c.suggestion.handoff)
  const example = exampleCall?.suggestion
  const exampleCosts = example ? expectedCosts(example.probs, matrix) : null
  const cheapest = exampleCosts ? Math.min(...LEVELS.map((l) => exampleCosts[l])) : 0

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[30px] leading-[36px] font-semibold tracking-[-0.02em] text-text">Costs</h1>
          <p className="mt-1 text-[13px] text-soft">Decision rule calibration and asymmetric triage penalty matrix.</p>
          <p className="mt-1 font-mono text-[11.5px] text-faint">ŷ = argmin_k Σ_j p_j · C[j][k] · hand off if min cost &gt; c</p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="ghost" icon={<RotateCcw strokeWidth={1.5} />} onClick={reset}>
            Reset to plan
          </Button>
          <Button
            size="sm"
            variant={dirty ? 'primary' : 'secondary'}
            icon={<Save strokeWidth={1.5} />}
            onClick={save}
            loading={saving}
            disabled={!dirty}
          >
            {dirty ? 'Save changes' : 'Saved'}
          </Button>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 items-start gap-4 xl:grid-cols-12">
        <Card className="overflow-hidden xl:col-span-8">
          <CardHeader icon={<Grid3x3 />} title="Cost matrix" />
          <div className="overflow-x-auto px-5 py-4">
            <table className="w-full min-w-[520px] border-collapse">
              <caption className="sr-only">Cost of predicting each level against each true level</caption>
              <thead>
                <tr>
                  <td />
                  <th scope="colgroup" colSpan={LEVELS.length} className="pb-1 text-center text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">
                    Predicted (columns)
                  </th>
                </tr>
                <tr>
                  <th scope="col" className="h-8 w-[132px] text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">
                    True level (rows)
                  </th>
                  {LEVELS.map((l) => (
                    <th key={l} scope="col" className="h-8 px-1 text-center">
                      <LevelTag level={l} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {LEVELS.map((t) => (
                  <tr key={t}>
                    <th scope="row" className="h-[52px] pr-2 text-left">
                      <LevelTag level={t} />
                    </th>
                    {LEVELS.map((p) => {
                      const diagonal = t === p
                      const under = triageDirection(p, t) === 'under'
                      return (
                        <td key={p} className="px-1 align-middle">
                          <input
                            type="number"
                            min={0}
                            max={50}
                            step={0.5}
                            value={matrix[t][p]}
                            aria-label={`Cost when true level is ${t} and predicted is ${p}${under ? ' (under-triage)' : ''}`}
                            onChange={(e) => setCell(t, p, e.target.value)}
                            className={cn(
                              'h-9 w-full rounded-[8px] border text-center font-mono text-[12.5px] tabular-nums',
                              'transition-colors duration-[var(--dur-fast)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent',
                              diagonal
                                ? 'border-border bg-surface-2 text-faint'
                                : under
                                  ? 'border-[var(--danger-line)] bg-[var(--danger-tint)] text-danger hover:border-danger'
                                  : 'border-border bg-surface text-text hover:border-border-strong',
                            )}
                          />
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="border-t border-border bg-surface-2 px-5 py-2.5 text-[12px] text-soft">Shaded cells below the diagonal are under-triage.</p>
        </Card>

        <div className="flex flex-col gap-4 xl:col-span-4">
          <Card className="overflow-hidden">
            <CardHeader icon={<SlidersHorizontal />} title="Threshold c" />
            <div className="px-5 py-4">
            <p data-num className="font-mono text-[32px] leading-9 font-semibold text-text">
              {threshold.toFixed(1)}
            </p>
            <label className="mt-2 block">
              <span className="sr-only">Abstain threshold c</span>
              <input
                type="range"
                min={0}
                max={8}
                step={0.1}
                value={threshold}
                onChange={(e) => {
                  setThreshold(Number(e.target.value))
                  touch()
                }}
                className="w-full accent-[var(--accent)]"
              />
            </label>
            <div className="mt-1 flex justify-between font-mono text-[10px] text-faint">
              <span>0</span>
              <span>8</span>
            </div>
            </div>
          </Card>

          <Card className="overflow-hidden">
            <CardHeader
              icon={<Sigma />}
              title="Worked example"
              subtitle={
                example ? (
                  <>
                    <span className="font-mono">{exampleCall?.id}</span>, B3 answer {example.level}
                  </>
                ) : undefined
              }
            />
            <div className="px-5 py-4">
            {example && exampleCosts ? (
              <>
                <div className="space-y-1.5">
                  {LEVELS.map((l) => {
                    const cost = exampleCosts[l]
                    const isCheapest = cost === cheapest
                    return (
                      <div key={l} className="flex items-center gap-2">
                        <LevelTag level={l} />
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
                          <div
                            className={cn('h-full rounded-full', isCheapest ? 'bg-accent' : 'bg-border-strong')}
                            style={{ width: `${Math.min(100, (cost / Math.max(cheapest * 3, 1)) * 100)}%` }}
                          />
                        </div>
                        <span data-num className={cn('w-[42px] text-right font-mono text-[11px]', isCheapest ? 'text-accent' : 'text-soft')}>
                          {cost.toFixed(2)}
                        </span>
                      </div>
                    )
                  })}
                </div>
                <p className="mt-4 flex items-center justify-between gap-3 rounded-[10px] border border-border bg-surface-2 px-3 py-2 text-[12px] text-soft">
                  <span className="font-mono">
                    Cheapest {cheapest.toFixed(2)} {cheapest <= threshold ? '≤' : '>'} c {threshold.toFixed(1)}
                    {':'}
                  </span>
                  <span
                    className={cn(
                      'rounded-[999px] border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em]',
                      cheapest <= threshold
                        ? 'border-[var(--ok-line)] bg-[var(--ok-tint)] text-ok'
                        : 'border-[var(--warn-line)] bg-[var(--warn-tint)] text-warn',
                    )}
                  >
                    {cheapest <= threshold ? 'answers' : 'hands off'}
                  </span>
                </p>
              </>
            ) : (
              <p className="text-[13px] text-soft">No answered B3 call to work from.</p>
            )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
