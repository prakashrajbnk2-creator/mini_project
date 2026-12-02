/**
 * Triage levels: the single source of truth.
 *
 * Direction: E is the most urgent, A the least. This follows the project
 * plan's cost matrix (true E predicted A costs 20, true A predicted E costs 4),
 * so under-triage is "predicted rank below gold rank".
 *
 * The words are our own wording and need confirming by the clinician reviewer.
 */

export type Level = 'A' | 'B' | 'C' | 'D' | 'E'

/** Ascending urgency: A is the least urgent, E the most. */
export const LEVELS: readonly Level[] = ['A', 'B', 'C', 'D', 'E']

/** A = 0 … E = 4. A larger rank is more urgent. */
export function levelRank(level: Level): number {
  return LEVELS.indexOf(level)
}

export type LevelTone = 'danger' | 'warn' | 'neutral'

/** Icon keys are mapped to components in `Pills.tsx`, which keeps this file free of JSX. */
export type LevelIcon = 'arrow-up-right' | 'chevron-up' | 'chevron-down' | 'dot' | 'arrow-down-right'

export interface LevelMeta {
  word: string
  tone: LevelTone
  icon: LevelIcon
  /** What the level means, in one short phrase. */
  hint: string
}

export const LEVEL_META: Record<Level, LevelMeta> = {
  E: { word: 'Immediate', tone: 'danger', icon: 'arrow-up-right', hint: 'Life-threatening, lights and sirens' },
  D: { word: 'Emergency', tone: 'danger', icon: 'chevron-up', hint: 'Time-critical, ALS crew' },
  C: { word: 'Urgent', tone: 'warn', icon: 'chevron-down', hint: 'Crew needed soon' },
  B: { word: 'Standard', tone: 'neutral', icon: 'dot', hint: 'Stable, needs assessment' },
  A: { word: 'Routine', tone: 'neutral', icon: 'arrow-down-right', hint: 'Advice or low acuity' },
}

export type TriageDirection = 'match' | 'under' | 'over'

/**
 * Compare a predicted level with the gold (or suggested) level.
 * `under`: predicted is less urgent than gold, the expensive direction.
 * `over`: predicted is more urgent than gold.
 */
export function triageDirection(predicted: Level, gold: Level): TriageDirection {
  const p = levelRank(predicted)
  const g = levelRank(gold)
  if (p === g) return 'match'
  return p < g ? 'under' : 'over'
}

/** Gold D or E answered A or B: the plan's severe miss. */
export function isSevereMiss(predicted: Level, gold: Level): boolean {
  return levelRank(gold) >= levelRank('D') && levelRank(predicted) <= levelRank('B')
}

/**
 * One-line response per level, our own wording, used when the dispatcher
 * chooses a level the rule does not carry. Needs clinician review.
 */
const LEVEL_RESPONSE: Record<Level, string> = {
  E: 'Closest unit now, lights and sirens, advanced life support following',
  D: 'Advanced life support unit, lights and sirens',
  C: 'Basic life support unit, standard response',
  B: 'Crew to assess the person, standard response',
  A: 'Advice only, no unit sent',
}

export function levelResponse(level: Level): string {
  return LEVEL_RESPONSE[level]
}
