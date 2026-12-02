import { describe, expect, it } from 'vitest'
import { cheapestChoice, expectedCosts, forcedHandoffCodes } from './costs'
import { LEVELS, levelRank, triageDirection } from './levels'
import { DEFAULT_COST_MATRIX } from './types'
import type { Level } from './levels'

/** cost(true, predicted): rows are the true level, columns the predicted one. */
const cost = (trueLevel: Level, predicted: Level) => DEFAULT_COST_MATRIX[trueLevel][predicted]

describe('level order: E is the most urgent', () => {
  it('ranks A lowest and E highest', () => {
    expect(LEVELS).toEqual(['A', 'B', 'C', 'D', 'E'])
    expect(levelRank('A')).toBe(0)
    expect(levelRank('E')).toBe(4)
  })

  it('treats a prediction below the gold level as under-triage', () => {
    expect(triageDirection('A', 'E')).toBe('under')
    expect(triageDirection('E', 'A')).toBe('over')
    expect(triageDirection('C', 'C')).toBe('match')
  })
})

describe('cost matrix follows the plan', () => {
  it('prices true E predicted A at 20 (under-triage)', () => {
    expect(cost('E', 'A')).toBe(20)
    expect(triageDirection('A', 'E')).toBe('under')
  })

  it('prices true A predicted E at 4 (over-triage)', () => {
    expect(cost('A', 'E')).toBe(4)
    expect(triageDirection('E', 'A')).toBe('over')
  })

  it('makes every under-triage cell cost at least as much as its mirrored over-triage cell', () => {
    for (const t of LEVELS) {
      for (const p of LEVELS) {
        if (triageDirection(p, t) === 'under') expect(cost(t, p)).toBeGreaterThan(cost(p, t))
      }
    }
  })
})

describe('cheapestChoice', () => {
  it('answers E when E is clearly the most likely level', () => {
    const r = cheapestChoice({ E: 0.6, D: 0.3, C: 0.1 })
    expect(r.level).toBe('E')
    expect(r.cost).toBe(0.5)
    expect(r.abstain).toBe(false)
  })

  it('abstains on a uniform distribution (cost 2.0 is above the 1.5 threshold)', () => {
    const r = cheapestChoice({ A: 0.2, B: 0.2, C: 0.2, D: 0.2, E: 0.2 })
    expect(r.level).toBe('E')
    expect(r.cost).toBe(2.0)
    expect(r.abstain).toBe(true)
  })

  it('computes expected cost as Σ p_j · C[j][k]', () => {
    const costs = expectedCosts({ E: 0.6, D: 0.3, C: 0.1 })
    // answering A when the truth is E 60% of the time: 0.6·20 + 0.3·15 + 0.1·10 = 17.5
    expect(costs.A).toBe(17.5)
  })
})

describe('forcedHandoffCodes', () => {
  const base = { citationVerified: true, redFlag: false, missingInfo: false, conflicting: false }

  it('adds CITATION_FAILED when the citation did not verify', () => {
    expect(forcedHandoffCodes({ ...base, citationVerified: false })).toContain('CITATION_FAILED')
  })

  it('adds RED_FLAG when a red flag was heard', () => {
    expect(forcedHandoffCodes({ ...base, redFlag: true })).toContain('RED_FLAG')
  })

  it('reports a cost above c as LOW_CONFIDENCE', () => {
    const codes = forcedHandoffCodes({ ...base, probs: { A: 0.2, B: 0.2, C: 0.2, D: 0.2, E: 0.2 } })
    expect(codes).toEqual(['LOW_CONFIDENCE'])
  })

  it('adds nothing when the case is clean and the cost is under c', () => {
    expect(forcedHandoffCodes({ ...base, probs: { E: 0.6, D: 0.3, C: 0.1 } })).toEqual([])
  })
})
