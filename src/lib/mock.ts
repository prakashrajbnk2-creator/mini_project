import type { CostMatrix, NoiseLevel, SystemId, SystemMetrics } from './types'
import { DEFAULT_COST_MATRIX } from './types'
import { ABSTAIN_THRESHOLD } from './fixtures/suggest'

/* Mock backend. Simulated data only: no real calls and no real caller data.
   The fixtures live in ./fixtures; this file re-exports them with the cost
   settings and the (empty) evaluation numbers. */

export { calls } from './fixtures/calls'
export { complaints, draftRules, ruleById, rules } from './fixtures/rules'
export { reviewCases } from './fixtures/review'

export const costMatrix: CostMatrix = DEFAULT_COST_MATRIX
export const abstainThreshold = ABSTAIN_THRESHOLD

/* ============================ evaluation ============================
   All `available: false` until the test split has actually been run.
   The screens render the "no numbers yet" state, never a fake curve.
   ==================================================================== */

function emptyMetrics(system: SystemId): SystemMetrics {
  return {
    system,
    coverage: null,
    accuracy: null,
    under_triage_rate: null,
    over_triage_rate: null,
    severe_miss_count: null,
    ece: null,
    citation_validity: null,
    hallucination_rate: null,
    escalation_precision: null,
    escalation_recall: null,
    clean_accuracy: null,
    noisy_accuracy: null,
    override_rate: null,
    available: false,
  }
}

export const systemMetrics: SystemMetrics[] = (['B0', 'B1', 'B2', 'B3'] as const).map(emptyMetrics)

/** Measured by the noise pipeline; null until it has run. */
export const werByNoise: Record<NoiseLevel, number | null> = { 1: null, 2: null, 3: null }

