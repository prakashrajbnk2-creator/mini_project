import { levelRank } from './levels'
import { clockLabel } from './replay'
import type { Call, CallStatus, DeploymentMode, Level, ReasonCode } from './types'

export type QueueFilter = 'needs' | 'live' | 'closed' | 'all'

export const FILTERS: { value: QueueFilter; label: string }[] = [
  { value: 'needs', label: 'Needs you' },
  { value: 'live', label: 'Live' },
  { value: 'closed', label: 'Closed' },
  { value: 'all', label: 'All' },
]

export const EMPTY_TEXT: Record<QueueFilter, string> = {
  needs: 'No calls need you right now.',
  live: 'No live calls.',
  closed: 'No closed calls.',
  all: 'No calls.',
}

export interface QueueRow {
  id: string
  call: Call
  status: CallStatus
  /** Null on a hand-off (the system proposes no level) or before the first suggestion. */
  level: Level | null
  reasons: ReasonCode[]
  /** Seconds since the call was handed over. Null unless the call is waiting. */
  waiting_s: number | null
}

/** Seconds the call has waited since its first hand-off event. */
export function waitingSeconds(call: Call): number {
  const entry = call.replay_suggestions.find((e) => e.suggestion.handoff)
  const at = entry ? (call.transcript[entry.after_turn - 1]?.at ?? 0) : 0
  return Math.max(0, call.duration_s - at)
}

/** A live call whose latest suggestion is a hand-off belongs to "Needs you". */
export function rowFor(call: Call): QueueRow {
  const s = call.suggestion
  const handoff = s?.handoff === true
  const status: CallStatus = call.status === 'closed' ? 'closed' : handoff ? 'handoff' : call.status
  return {
    id: call.id,
    call,
    status,
    level: handoff ? null : (s?.level ?? null),
    reasons: handoff ? s.reason_codes : [],
    waiting_s: status === 'handoff' ? waitingSeconds(call) : null,
  }
}

export function filterRows(rows: QueueRow[], filter: QueueFilter): QueueRow[] {
  if (filter === 'all') return rows
  const want: CallStatus = filter === 'needs' ? 'handoff' : filter
  return rows.filter((r) => r.status === want)
}

/** A call is a test call unless the backend says `test_call: false`. */
export function isTestCall(call: Call): boolean {
  return call.test_call !== false
}

/** Dispatchers working real calls (assist, live) do not count test calls. Elsewhere everything is a test call, so nothing is hidden. */
export function countable(rows: QueueRow[], mode: DeploymentMode | undefined): QueueRow[] {
  return mode === 'assist' || mode === 'live' ? rows.filter((r) => !isTestCall(r.call)) : rows
}

export function countRows(rows: QueueRow[]): Record<QueueFilter, number> {
  return {
    needs: filterRows(rows, 'needs').length,
    live: filterRows(rows, 'live').length,
    closed: filterRows(rows, 'closed').length,
    all: rows.length,
  }
}

const GROUP: Record<CallStatus, number> = { handoff: 0, live: 1, closed: 2 }

/** Hand-offs first (longest wait first), then live by level (E first), then closed, most recent first. */
export function sortRows(rows: QueueRow[]): QueueRow[] {
  return [...rows].sort((a, b) => {
    const g = GROUP[a.status] - GROUP[b.status]
    if (g !== 0) return g
    if (a.status === 'handoff') {
      const w = (b.waiting_s ?? 0) - (a.waiting_s ?? 0)
      if (w !== 0) return w
    } else if (a.status === 'live') {
      const l = (b.level ? levelRank(b.level) : -1) - (a.level ? levelRank(a.level) : -1)
      if (l !== 0) return l
    } else {
      // Decision-log IDs rise with time, so the highest is the latest.
      const d = (b.call.final_decision?.log_id ?? '').localeCompare(a.call.final_decision?.log_id ?? '')
      if (d !== 0) return d
      const t = b.call.started_at.localeCompare(a.call.started_at)
      if (t !== 0) return t
    }
    return a.id.localeCompare(b.id)
  })
}

/** Duration for live and closed calls, time waiting for a hand-off. */
export function timeLabel(row: QueueRow): string {
  return row.waiting_s !== null ? `${clockLabel(row.waiting_s)} waiting` : clockLabel(row.call.duration_s)
}
