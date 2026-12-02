import * as React from 'react'
import { AlertTriangle, Download } from 'lucide-react'
import { api } from '../lib/api'
import { useAsync } from '../hooks/useAsync'
import { useAuth } from '../lib/auth'
import {
  AGREEMENT_LABEL,
  MARK_LABEL,
  NO_FILTERS,
  agreementOf,
  fieldCsv,
  filterFieldCalls,
  summaryView,
  type FieldFilters,
} from '../lib/field'
import { csvBlob } from '../lib/studyExport'
import { REASON_CODES, REASON_LABELS, type FieldAgreement, type FieldCall, type FieldReview, type ReasonCode } from '../lib/types'
import { Button } from '../components/ui/Button'
import { Select } from '../components/ui/Controls'
import { LevelPill, ReasonPill } from '../components/ui/Pills'
import { Card, EmptyState, Skeleton } from '../components/ui/Primitives'
import { useToast } from '../components/ui/Toast'
import { DataTable, type Column } from '../components/console/DataTable'
import { FieldDetail } from '../components/console/FieldDetail'

const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

const AGREEMENT_OPTIONS: { value: FieldFilters['agreement']; label: string }[] = [
  { value: 'all', label: 'All calls' },
  ...(['agreed', 'differed', 'handed_off'] as FieldAgreement[]).map((a) => ({ value: a, label: AGREEMENT_LABEL[a] })),
]

const REASON_OPTIONS: { value: FieldFilters['reason']; label: string }[] = [
  { value: 'all', label: 'Any reason' },
  ...REASON_CODES.map((r: ReasonCode) => ({ value: r, label: REASON_LABELS[r] })),
]

/**
 * Field review. Researchers and clinicians see redacted calls: no transcript, number, place, ground-truth
 * label, error rate or system name. A clinician records their own level, a note and a mark on each call.
 */
export default function Field() {
  const { session } = useAuth()
  const { toast } = useToast()
  const [reload, setReload] = React.useState(0)
  const state = useAsync(() => api.getFieldReview(), [reload])
  const [filters, setFilters] = React.useState<FieldFilters>(NO_FILTERS)
  const [openId, setOpenId] = React.useState<string | null>(null)
  // Reviews saved on this screen, laid over what the server sent.
  const [saved, setSaved] = React.useState<Record<string, FieldReview>>({})

  const calls = React.useMemo<FieldCall[]>(
    () => (state.data?.calls ?? []).map((c) => ({ ...c, review: saved[c.id] ?? c.review })),
    [state.data, saved],
  )
  const rows = filterFieldCalls(calls, filters)
  const open = calls.find((c) => c.id === openId) ?? null
  const isClinician = session?.role === 'clinician'

  const columns: Column<FieldCall>[] = [
    {
      key: 'id',
      header: 'Call',
      render: (r) => (
        <button
          type="button"
          onClick={() => setOpenId(r.id)}
          className="rounded-[4px] font-mono text-[12.5px] font-medium text-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          {r.id}
        </button>
      ),
    },
    { key: 'date', header: 'Date', render: (r) => <span data-num className="font-mono text-[12.5px] text-soft">{r.date}</span> },
    {
      key: 'complaint',
      header: 'Complaint',
      render: (r) => (r.complaint ? sentence(r.complaint) : <span className="text-faint">Not classified</span>),
    },
    {
      key: 'suggested',
      header: 'Suggested',
      render: (r) =>
        r.suggested_level ? (
          <LevelPill level={r.suggested_level} />
        ) : (
          <span className="flex flex-wrap items-center gap-1.5">
            {r.reason_codes.length > 0 ? (
              r.reason_codes.map((c) => <ReasonPill key={c} reason={c} />)
            ) : (
              <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-warn">
                <AlertTriangle aria-hidden className="size-3.5" strokeWidth={1.5} />
                Hand-off
              </span>
            )}
          </span>
        ),
    },
    { key: 'dispatcher', header: 'Dispatcher', render: (r) => <LevelPill level={r.dispatcher_level} /> },
    { key: 'agreement', header: 'Agreement', render: (r) => AGREEMENT_LABEL[agreementOf(r)] },
    {
      key: 'severe',
      header: 'Severe miss',
      render: (r) => (r.severe_miss ? <span className="text-[12px] font-semibold text-danger">Severe miss</span> : <span className="text-faint">No</span>),
    },
    {
      key: 'review',
      header: isClinician ? 'Your review' : 'Reviewed',
      render: (r) => (r.review ? MARK_LABEL[r.review.mark] : <span className="text-faint">Not reviewed</span>),
    },
  ]

  const exportCsv = () => {
    const { csv, rows: n } = fieldCsv(calls)
    if (n === 0) {
      toast({ tone: 'info', title: 'Nothing to export yet', detail: 'Review a call first.' })
      return
    }
    const url = URL.createObjectURL(csvBlob(csv))
    const link = document.createElement('a')
    link.href = url
    link.download = `field-review-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const summary = state.data ? summaryView(state.data.summary, state.data.min_count) : null

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[30px] leading-[36px] font-semibold tracking-[-0.02em] text-text">Field review</h1>
          <p className="mt-1 text-[13px] text-soft">
            Redacted post-dispatch clinical review and human-AI agreement analysis.
          </p>
        </div>
        <Button size="sm" variant="secondary" icon={<Download strokeWidth={1.5} />} onClick={exportCsv} disabled={state.status !== 'ready'}>
          Export CSV
        </Button>
      </div>

      <Card className="px-5 py-4">
        {summary === null ? (
          <Skeleton className="h-8 w-2/3" />
        ) : summary.kind === 'too_few' ? (
          <p role="status" className="text-[13px] font-medium text-soft">
            Too few calls
          </p>
        ) : (
          <dl aria-label="Summary" className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {summary.items.map((i) => (
              <div key={i.label}>
                <dt className="text-[12px] leading-4 text-soft">{i.label}</dt>
                <dd data-num className="mt-1 font-mono text-[22px] leading-7 font-medium text-text">
                  {i.value}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </Card>

      <Card className="overflow-hidden">
        <div role="group" aria-label="Filter calls" className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-3">
          <Select label="Agreement" value={filters.agreement} onChange={(agreement) => setFilters((f) => ({ ...f, agreement }))} options={AGREEMENT_OPTIONS} className="w-[160px]" />
          <Select label="Hand-off reason" value={filters.reason} onChange={(reason) => setFilters((f) => ({ ...f, reason }))} options={REASON_OPTIONS} className="w-[200px]" />
          <label className="inline-flex h-9 items-center gap-2 text-[13px] text-text">
            <input
              type="checkbox"
              checked={filters.severe}
              onChange={(e) => setFilters((f) => ({ ...f, severe: e.target.checked }))}
              className="size-4 accent-[var(--accent)]"
            />
            Severe misses only
          </label>
          {filters.agreement !== 'all' || filters.severe || filters.reason !== 'all' ? (
            <Button size="sm" variant="ghost" onClick={() => setFilters(NO_FILTERS)}>
              Clear filters
            </Button>
          ) : null}
        </div>
        <DataTable
          caption="Redacted field calls"
          columns={columns}
          rows={rows}
          loading={state.status === 'loading'}
          error={state.status === 'error' ? state.error : null}
          onRetry={() => setReload((n) => n + 1)}
          onRowClick={(r, e) => {
            if (!(e.target as HTMLElement).closest('button')) setOpenId(r.id)
          }}
          empty={
            <EmptyState
              className="min-h-[176px] items-center justify-center text-center"
              title="No calls match"
              body="Change or clear the filters."
            />
          }
        />
      </Card>

      <FieldDetail
        call={open}
        clinicianId={session?.user ?? ''}
        canReview={isClinician}
        onClose={() => setOpenId(null)}
        onSaved={(id, review) => {
          setSaved((s) => ({ ...s, [id]: review }))
          toast({ tone: 'ok', title: 'Review saved', detail: id })
        }}
      />
    </div>
  )
}
