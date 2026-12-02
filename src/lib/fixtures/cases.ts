import type { Complaint, Level, SystemId } from '../types'
import { calls, gold } from './calls'

/**
 * Case-level comparison rows for the Evaluation screen. This is the only view
 * that joins a call to its gold label. B0 to B2 have not been run on these
 * calls, so their answers are null: no placeholder answers, ever.
 */

export interface CaseAnswer {
  /** Null on a hand-off. */
  level: Level | null
  handoff: boolean
  rule_id: string | null
}

export interface CaseRow {
  /** Call ID, used as the row key. */
  id: string
  scenario_id: string
  complaint: Complaint | null
  channel: 'clean' | 'noisy'
  gold_level: Level
  answers: Record<SystemId, CaseAnswer | null>
}

export const caseRows: CaseRow[] = calls.flatMap((c) => {
  const g = gold[c.scenario_id]
  const s = c.replay_suggestions.at(-1)?.suggestion
  if (!g || !s) return []
  const row: CaseRow = {
    id: c.id,
    scenario_id: c.scenario_id,
    complaint: c.complaint,
    channel: s.channel,
    gold_level: g.gold_level,
    answers: {
      B0: null,
      B1: null,
      B2: null,
      B3: { level: s.level, handoff: s.handoff, rule_id: s.rule_id },
    },
  }
  return [row]
})
