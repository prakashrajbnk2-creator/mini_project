import * as React from 'react'
import { AlertTriangle, ArrowRight, CheckCircle2, Phone, ShieldAlert } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../lib/api'
import { useAsync } from '../hooks/useAsync'
import { useAuth } from '../lib/auth'
import { countable, rowFor, sortRows, timeLabel, type QueueRow } from '../lib/queue'
import type { Call } from '../lib/types'
import { LevelPill, ReasonPill, StatusPill } from '../components/ui/Pills'
import { Button } from '../components/ui/Button'
import { Card, EmptyState, Skeleton } from '../components/ui/Primitives'
import { DataTable, type Column } from '../components/console/DataTable'
import { ShiftActivity, type HourBucket } from '../components/console/Charts'
import { StatCard, StatCardSkeleton } from '../components/console/StatCard'

const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Calls per start hour, taken from the calls themselves. Padded so the chart always has a span. */
function byHour(calls: Call[]): HourBucket[] {
  const hours = calls.map((c) => Number.parseInt(c.started_at.slice(0, 2), 10)).filter((h) => !Number.isNaN(h))
  if (hours.length === 0) return []
  const lo = Math.min(...hours)
  const hi = Math.max(Math.max(...hours), lo + 3)
  return Array.from({ length: hi - lo + 1 }, (_, i) => ({
    hour: lo + i,
    calls: hours.filter((h) => h === lo + i).length,
  }))
}

const columns: Column<QueueRow>[] = [
  {
    key: 'id',
    header: 'Call',
    sortValue: (r) => r.id,
    render: (r) => <span className="font-mono text-[12.5px] font-medium text-text">{r.id}</span>,
  },
  {
    key: 'complaint',
    header: 'Complaint',
    sortValue: (r) => r.call.complaint ?? null,
    render: (r) => (r.call.complaint ? sentence(r.call.complaint) : <span className="text-faint">Not classified</span>),
  },
  {
    key: 'level',
    header: 'Suggested',
    sortValue: (r) => (r.status === 'handoff' ? 'Hand-off' : r.level ? `Level ${r.level}` : 'Waiting'),
    render: (r) =>
      r.status === 'handoff' ? (
        <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-warn">
          <AlertTriangle aria-hidden className="size-3.5" strokeWidth={1.5} />
          Hand-off
        </span>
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

export default function Dashboard() {
  const [reload, setReload] = React.useState(0)
  const state = useAsync(() => api.getCalls(), [reload])
  const navigate = useNavigate()
  const { session } = useAuth()

  const rows = React.useMemo(() => sortRows((state.data ?? []).map(rowFor)), [state.data])
  // Dispatchers on real calls (assist, live) do not count test calls.
  const counted = countable(rows, session?.deployment_mode)
  const needs = counted.filter((r) => r.status === 'handoff')
  const live = counted.filter((r) => r.status === 'live')
  const closed = counted.filter((r) => r.status === 'closed')
  const redFlags = needs.filter((r) => r.reasons.includes('RED_FLAG'))
  const hours = React.useMemo(() => byHour(state.data ?? []), [state.data])
  const loading = state.status === 'loading'

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[30px] leading-[36px] font-semibold tracking-[-0.02em] text-text">Dashboard</h1>
          <p className="mt-1 text-[13px] text-soft">
            Operational triage queue, active hand-offs, and shift volume metrics.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link to="/console/calls">
            <Button variant="secondary" size="sm" icon={<ArrowRight aria-hidden className="size-3.5" strokeWidth={1.5} />}>
              All calls
            </Button>
          </Link>
          <Link to="/console/calls/live">
            <Button variant="primary" size="sm" icon={<Phone aria-hidden className="size-3.5" />}>
              Live call
            </Button>
          </Link>
        </div>
      </div>

      <section aria-label="Summary" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)
        ) : (
          <>
            <StatCard label="Live calls" value={live.length} context="Being answered now" icon={<Phone />} countUp />
            <StatCard
              label="Need you"
              value={needs.length}
              context="Handed off, waiting for a decision"
              icon={<AlertTriangle />}
              countUp
            />
            <StatCard
              label="Red flags"
              value={redFlags.length}
              context="Always handed off"
              icon={<ShieldAlert />}
              countUp
            />
            <StatCard label="Closed" value={closed.length} context="Decision recorded" icon={<CheckCircle2 />} countUp />
          </>
        )}
      </section>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-5 py-4">
            <h2 className="text-[16px] leading-6 font-semibold text-text">Recent calls</h2>
            <Link to="/console/calls?filter=all" className="text-[13px] font-medium text-accent hover:underline">
              View all
            </Link>
          </div>
          <DataTable
            caption="Recent calls"
            columns={columns}
            rows={rows.slice(0, 6)}
            loading={loading}
            error={state.error}
            onRetry={() => setReload((n) => n + 1)}
            onRowClick={(r) => navigate(`/console/calls/${r.id}`)}
            rowAccent={(r) => r.status === 'handoff'}
            empty={<p className="grid min-h-[220px] place-items-center px-5 text-[13px] text-soft">No calls.</p>}
          />
        </Card>

        <div className="flex flex-col gap-5">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <h2 className="text-[16px] leading-6 font-semibold text-text">Needs you</h2>
              <Link to="/console/calls" className="text-[13px] font-medium text-accent hover:underline">
                Open queue
              </Link>
            </div>
            {loading ? (
              <div className="space-y-3 p-5">
                <Skeleton className="h-10" />
                <Skeleton className="h-10" />
              </div>
            ) : needs.length === 0 ? (
              <EmptyState
                className="min-h-[176px] items-center justify-center text-center"
                title="Nothing waiting"
                body="No calls need you right now."
              />
            ) : (
              <ul>
                {needs.slice(0, 4).map((r) => (
                  <li key={r.id} className="border-b border-border last:border-b-0">
                    <Link
                      to={`/console/calls/${r.id}`}
                      className="block px-5 py-3 transition-colors duration-[var(--dur-fast)] hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-accent"
                    >
                      <span className="flex items-center justify-between gap-3">
                        <span className="font-mono text-[12.5px] font-medium text-text">{r.id}</span>
                        <span data-num className="font-mono text-[12px] text-faint">
                          {timeLabel(r)}
                        </span>
                      </span>
                      <span className="mt-1 block text-[13px] text-soft">
                        {r.call.complaint ? sentence(r.call.complaint) : 'Not classified'}
                      </span>
                      <span className="mt-2 flex flex-wrap gap-1.5">
                        {r.reasons.map((c) => (
                          <ReasonPill key={c} reason={c} />
                        ))}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5">
            <div className="flex items-baseline justify-between">
              <h2 className="text-[16px] leading-6 font-semibold text-text">Calls by hour</h2>
              <span className="text-[12px] text-faint">Start time</span>
            </div>
            <div className="mt-3">
              {loading ? <Skeleton className="h-[168px]" /> : hours.length > 0 ? <ShiftActivity data={hours} /> : null}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
