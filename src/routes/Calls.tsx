import * as React from 'react'
import { AlertTriangle } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useAsync } from '../hooks/useAsync'
import { cn } from '../lib/cn'
import {
  EMPTY_TEXT,
  FILTERS,
  countRows,
  filterRows,
  rowFor,
  sortRows,
  timeLabel,
  type QueueFilter,
  isTestCall,
  countable,
  type QueueRow,
} from '../lib/queue'
import { LevelPill, ReasonPill, StatusPill } from '../components/ui/Pills'
import { Card } from '../components/ui/Primitives'
import { useAuth } from '../lib/auth'
import { CallKindTag } from '../components/console/CallInfoBits'
import { ValidationBanner } from '../components/console/ValidationBanner'
import { DataTable, type Column } from '../components/console/DataTable'

const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

const columns: Column<QueueRow>[] = [
  {
    key: 'id',
    header: 'Call',
    sortValue: (r) => r.id,
    render: (r) => (
      <Link
        to={`/console/calls/${r.id}`}
        className="rounded-[4px] font-mono text-[12.5px] font-medium text-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        {r.id}
      </Link>
    ),
  },
  {
    key: 'kind',
    header: 'Type',
    sortValue: (r) => (isTestCall(r.call) ? 'Test' : 'Live'),
    render: (r) => <CallKindTag test={isTestCall(r.call)} />,
  },
  {
    key: 'complaint',
    header: 'Complaint',
    sortValue: (r) => r.call.complaint ?? null,
    render: (r) => (r.call.complaint ? sentence(r.call.complaint) : <span className="text-faint">Not classified</span>),
  },
  {
    key: 'suggested',
    header: 'Suggested',
    sortValue: (r) =>
      r.status === 'handoff' || r.call.suggestion?.handoff
        ? 'Hand-off'
        : r.level
          ? `Level ${r.level}`
          : 'Waiting',
    render: (r) =>
      r.status === 'handoff' || r.call.suggestion?.handoff ? (
        r.reasons.length > 0 ? (
          <span className="flex flex-wrap gap-1.5">
            {r.reasons.map((c) => (
              <ReasonPill key={c} reason={c} />
            ))}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-warn">
            <AlertTriangle aria-hidden className="size-3.5" strokeWidth={1.5} />
            Hand-off
          </span>
        )
      ) : r.level ? (
        <LevelPill level={r.level} />
      ) : (
        <span className="text-[12px] text-faint">Waiting</span>
      ),
  },
  {
    key: 'status',
    header: 'Status',
    sortValue: (r) => r.status,
    render: (r) => <StatusPill status={r.status} />,
  },
  {
    key: 'time',
    header: 'Time',
    align: 'right',
    sortValue: (r) => (r.waiting_s !== null ? r.waiting_s : r.call.duration_s),
    render: (r) => (
      <span data-num className="font-mono text-[12.5px] text-soft">
        {timeLabel(r)}
      </span>
    ),
  },
]

export default function Calls() {
  const [reload, setReload] = React.useState(0)
  const state = useAsync(() => api.getCalls(), [reload])
  const navigate = useNavigate()
  const { session } = useAuth()
  const [params, setParams] = useSearchParams()

  const asked = params.get('filter')
  const filter: QueueFilter = FILTERS.some((f) => f.value === asked) ? (asked as QueueFilter) : 'needs'

  const all = React.useMemo(() => (state.data ?? []).map(rowFor), [state.data])
  // Dispatchers on real calls do not count test calls; the rows keep their Test tag.
  const counts = countRows(countable(all, session?.deployment_mode))
  const rows = sortRows(filterRows(all, filter))

  return (
    <div className="flex flex-col gap-5">
      <ValidationBanner />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[30px] leading-[36px] font-semibold tracking-[-0.02em] text-text">Calls</h1>
          <p className="mt-1 text-[13px] text-soft">
            Operational triage queue, dispatcher hand-offs, and closed emergency call history.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setReload((n) => n + 1)}
            aria-label="Refresh calls queue"
            className="grid size-9 place-items-center rounded-[8px] border border-border bg-surface text-soft shadow-[var(--shadow-hair)] transition-colors duration-[var(--dur-fast)] hover:border-border-strong hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <span className={cn('text-faint', state.status === 'loading' && 'animate-spin')}>↻</span>
          </button>
          <Link
            to="/console/calls/live"
            className="inline-flex h-9 items-center gap-2 rounded-[8px] bg-accent px-3.5 text-[13px] font-medium text-[var(--accent-contrast)] shadow-[0_1px_2px_rgba(0,0,0,0.08)] hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Start live call
          </Link>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="px-5 pt-1.5">
          <div role="group" aria-label="Filter calls" className="flex flex-wrap items-center gap-1 border-b border-border">
            {FILTERS.map((f) => {
              const active = f.value === filter
              return (
                <button
                  key={f.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setParams(f.value === 'needs' ? {} : { filter: f.value }, { replace: true })}
                  className={cn(
                    'relative -mb-px h-10 border-b-2 px-2.5 text-[13px] font-medium transition-colors duration-[var(--dur-fast)]',
                    'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent',
                    active ? 'border-accent text-text' : 'border-transparent text-soft hover:text-text',
                  )}
                >
                  {f.label}
                  {state.status === 'ready' ? (
                    <span
                      data-num
                      className={cn(
                        'ml-1.5 rounded-[999px] border px-1.5 py-px font-mono text-[11px]',
                        active ? 'border-[var(--accent-line)] bg-[var(--accent-tint)] text-accent' : 'border-border text-faint',
                      )}
                    >
                      {counts[f.value]}
                    </span>
                  ) : null}
                </button>
              )
            })}
          </div>
        </div>

        <DataTable
          caption="Calls"
          columns={columns}
          rows={rows}
          loading={state.status === 'loading'}
          error={state.error}
          onRetry={() => setReload((n) => n + 1)}
          rowAccent={(r) => r.status === 'handoff'}
          onRowClick={(r, e) => {
            if ((e.target as HTMLElement).closest('a')) return
            navigate(`/console/calls/${r.id}`)
          }}
          empty={
            <p className="grid min-h-[136px] place-items-center px-5 text-center text-[13px] text-soft">
              {EMPTY_TEXT[filter]}
            </p>
          }
        />
      </Card>
    </div>
  )
}
