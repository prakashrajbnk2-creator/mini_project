import { describe, expect, it } from 'vitest'
import type { AiSuggestion, TranscriptLine } from '../types'
import { calls, gold } from './calls'
import { draftRules, rules } from './rules'
import { reviewCases } from './review'
import { canAccept } from '../replay'
import { LEVELS } from '../levels'

const ruleById = new Map(rules.map((r) => [r.rule_id, r]))
const redFlagTerms = (complaint: string | null) =>
  rules.filter((r) => r.complaint === complaint).flatMap((r) => r.red_flags.map((t) => t.toLowerCase()))
const callerText = (lines: TranscriptLine[], turns: number) =>
  lines.slice(0, turns).filter((l) => l.speaker === 'caller').map((l) => l.text.toLowerCase())

/** The invariants every suggestion fixture must satisfy, wherever it is used. */
function checkSuggestion(s: AiSuggestion, lines: TranscriptLine[], turns: number) {
  if (s.red_flag_phrases.length > 0) {
    expect(s.handoff).toBe(true)
    expect(s.reason_codes).toContain('RED_FLAG')
    const said = callerText(lines, turns)
    for (const p of s.red_flag_phrases) expect(said.some((t) => t.includes(p.toLowerCase()))).toBe(true)
  }
  if (s.handoff) {
    expect(s.reason_codes.length).toBeGreaterThan(0)
    expect(s.level).toBeNull()
    expect(canAccept(s)).toBe(false)
  } else {
    expect(s.citation?.verified).toBe(true)
    expect(s.level).not.toBeNull()
    expect(s.red_flag_phrases).toEqual([])
    expect(canAccept(s)).toBe(true)
    // The quoted support must really be in the transcript.
    const all = lines.map((l) => l.text)
    for (const sup of s.citation!.supporting_sentences) expect(all.some((t) => t.includes(sup.text))).toBe(true)
  }
  if (s.rule_id) {
    const rule = ruleById.get(s.rule_id)
    expect(rule).toBeDefined()
    if (s.level) expect(rule!.level).toBe(s.level)
    expect(s.rule_id.split('-')[1]).toBe(rule!.level)
  }
}

describe('fixture KB', () => {
  it('has 19 published rules with unique IDs and a draft', () => {
    expect(rules).toHaveLength(19)
    const ids = [...rules, ...draftRules].map((r) => r.rule_id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('has the 10 complaints from the plan', () => {
    expect(new Set(rules.map((r) => r.complaint)).size).toBe(10)
  })

  it('keeps the plan example CHEST-D-01 at level D', () => {
    expect(ruleById.get('CHEST-D-01')?.level).toBe('D')
  })
})

describe('call fixtures', () => {
  it('has 10 to 12 calls', () => {
    expect(calls.length).toBeGreaterThanOrEqual(10)
    expect(calls.length).toBeLessThanOrEqual(12)
  })

  for (const call of calls) {
    for (const entry of call.replay_suggestions) {
      it(`${call.id} @turn ${entry.after_turn}`, () => {
        checkSuggestion(entry.suggestion, call.transcript, entry.after_turn)
        if (entry.suggestion.rule_id) {
          expect(ruleById.get(entry.suggestion.rule_id)?.complaint).toBe(call.complaint)
        }
      })
    }
  }

  it('hands off every moment a caller has said a red-flag term of the complaint', () => {
    for (const call of calls) {
      const terms = redFlagTerms(call.complaint)
      for (const entry of call.replay_suggestions) {
        const heard = callerText(call.transcript, entry.after_turn).some((t) => terms.some((x) => t.includes(x)))
        const s = entry.suggestion
        expect(`${call.id}@${entry.after_turn}:${heard}`).toBe(
          `${call.id}@${entry.after_turn}:${s.reason_codes.includes('RED_FLAG')}`,
        )
      }
    }
  })

  it('has at least 3 red-flag hand-offs at different levels, including a cardiac arrest', () => {
    const rf = calls.filter((c) => c.suggestion?.reason_codes.includes('RED_FLAG'))
    expect(rf.length).toBeGreaterThanOrEqual(3)
    expect(new Set(rf.map((c) => gold[c.scenario_id]!.gold_level)).size).toBeGreaterThanOrEqual(2)
    expect(rf.some((c) => c.complaint === 'cardiac arrest')).toBe(true)
  })

  it('has at least 4 answered calls, one at level D and one noisy', () => {
    const ok = calls.filter((c) => c.suggestion && !c.suggestion.handoff)
    expect(ok.length).toBeGreaterThanOrEqual(4)
    expect(ok.some((c) => c.suggestion!.level === 'D')).toBe(true)
    expect(ok.some((c) => c.suggestion!.channel === 'noisy')).toBe(true)
  })

  it('covers every other reason code with a hand-off', () => {
    const codes = new Set(calls.flatMap((c) => c.suggestion?.reason_codes ?? []))
    for (const code of ['MISSING_INFO', 'CITATION_FAILED', 'LOW_CONFIDENCE', 'CONFLICTING_ANSWERS', 'RED_FLAG']) {
      expect(codes.has(code as never)).toBe(true)
    }
  })

  it('has one flip call: answered first, red-flag hand-off later', () => {
    const flips = calls.filter((c) => {
      const [first, ...rest] = c.replay_suggestions.map((e) => e.suggestion)
      return first && !first.handoff && rest.some((s) => s.handoff && s.reason_codes.includes('RED_FLAG'))
    })
    expect(flips).toHaveLength(1)
  })

  it('shows every level as a suggested or final level', () => {
    const seen = new Set<string>()
    for (const c of calls) {
      if (c.suggestion?.level) seen.add(c.suggestion.level)
      if (c.final_decision) seen.add(c.final_decision.final_level)
    }
    for (const l of LEVELS) expect(seen.has(l)).toBe(true)
  })

  it('gives each closed call a final decision, and each hand-off none of its own level', () => {
    for (const c of calls.filter((x) => x.status === 'closed')) expect(c.final_decision).toBeDefined()
    for (const c of calls.filter((x) => x.final_decision?.decision === 'handed_off')) {
      expect(c.final_decision!.suggested_level).toBeNull()
    }
  })

  it('has a gold label for every call, in its own complaint', () => {
    for (const c of calls) {
      const g = gold[c.scenario_id]
      expect(g).toBeDefined()
      expect(ruleById.get(g!.gold_rule_id)?.complaint).toBe(c.complaint)
      expect(g!.gold_rule_id.split('-')[1]).toBe(g!.gold_level)
    }
  })

  it('has unique CALL- and SCN- IDs', () => {
    expect(new Set(calls.map((c) => c.id)).size).toBe(calls.length)
    expect(new Set(calls.map((c) => c.scenario_id)).size).toBe(calls.length)
    for (const c of calls) {
      expect(c.id).toMatch(/^CALL-\d{4}$/)
      expect(c.scenario_id).toMatch(/^SCN-\d{3}$/)
    }
  })

  it('has no gold or needs_human field on any Call', () => {
    for (const c of calls) expect(Object.keys(c).filter((k) => /gold|needs_human/.test(k))).toEqual([])
  })

  it('has no caller details or place names', () => {
    const blob = JSON.stringify(calls)
    expect(blob).not.toMatch(/\+91|caller_masked|Bengaluru|Kannada|Jayanagar|Whitefield|Koramangala/)
  })
})

describe('review cards', () => {
  it('has 20 to 30 cards, with distinct IDs and order', () => {
    expect(reviewCases.length).toBeGreaterThanOrEqual(20)
    expect(reviewCases.length).toBeLessThanOrEqual(30)
    expect(new Set(reviewCases.map((c) => c.id)).size).toBe(reviewCases.length)
    expect(reviewCases.map((c) => c.order)).toEqual(reviewCases.map((_, i) => i + 1))
  })

  it('has no two cards with the same call', () => {
    expect(new Set(reviewCases.map((c) => c.call_id)).size).toBe(reviewCases.length)
  })

  it('obeys the suggestion invariants on every card', () => {
    for (const c of reviewCases) {
      checkSuggestion(c.suggestion, c.transcript, c.transcript.length)
      const complaint = ruleById.get(c.suggestion.rule_id ?? '')?.complaint ?? null
      const heard = callerText(c.transcript, c.transcript.length).some((t) =>
        redFlagTerms(complaint).some((x) => t.includes(x)),
      )
      expect(`${c.id}:${heard}`).toBe(`${c.id}:${c.suggestion.reason_codes.includes('RED_FLAG')}`)
    }
  })

  it('covers each level among answered cards, and includes red-flag hand-offs', () => {
    const levels = new Set(reviewCases.map((c) => c.suggestion.level).filter(Boolean))
    for (const l of LEVELS) expect(levels.has(l)).toBe(true)
    expect(reviewCases.filter((c) => c.suggestion.reason_codes.includes('RED_FLAG')).length).toBeGreaterThanOrEqual(3)
  })

  it('keeps most cards answered, so the override rate has a denominator', () => {
    const answeredCount = reviewCases.filter((c) => !c.suggestion.handoff).length
    expect(answeredCount).toBeGreaterThanOrEqual(12)
  })
})
