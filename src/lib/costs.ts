import type { CostMatrix, Level, ReasonCode } from './types'
import { DEFAULT_COST_MATRIX } from './types'
import { LEVELS } from './levels'

/**
 * Expected cost of answering k, given calibrated probabilities p and the
 * cost matrix C:  Σ_j p_j · C[j][k]   (rows = true level, columns = predicted)
 * This mirrors the abstention rule in the project plan.
 */
export function expectedCosts(
  probs: Partial<Record<Level, number>>,
  matrix: CostMatrix = DEFAULT_COST_MATRIX,
): Record<Level, number> {
  const out = {} as Record<Level, number>
  for (const k of LEVELS) {
    let total = 0
    for (const j of LEVELS) {
      total += (probs[j] ?? 0) * matrix[j][k]
    }
    out[k] = Math.round(total * 10) / 10
  }
  return out
}

/** Cheapest level, and whether its cost clears the human-review threshold c. */
export function cheapestChoice(
  probs: Partial<Record<Level, number>>,
  matrix: CostMatrix = DEFAULT_COST_MATRIX,
  threshold = 1.5,
): { level: Level; cost: number; abstain: boolean } {
  const costs = expectedCosts(probs, matrix)
  let best: Level = 'A'
  for (const k of LEVELS) if (costs[k] < costs[best]) best = k
  return { level: best, cost: costs[best], abstain: costs[best] > threshold }
}

/**
 * Hand-off triggers. A cost above c is reported as LOW_CONFIDENCE: the plan has
 * five reason codes and no separate code for the cost rule.
 */
export function forcedHandoffCodes(input: {
  probs?: Partial<Record<Level, number>>
  citationVerified: boolean
  redFlag: boolean
  missingInfo: boolean
  conflicting: boolean
  threshold?: number
  matrix?: CostMatrix
}): ReasonCode[] {
  const codes: ReasonCode[] = []
  if (input.citationVerified === false) codes.push('CITATION_FAILED')
  if (input.redFlag) codes.push('RED_FLAG')
  if (input.missingInfo) codes.push('MISSING_INFO')
  if (input.conflicting) codes.push('CONFLICTING_ANSWERS')
  if (input.probs) {
    const { abstain } = cheapestChoice(input.probs, input.matrix, input.threshold ?? 1.5)
    if (abstain) codes.push('LOW_CONFIDENCE')
  }
  return codes
}
