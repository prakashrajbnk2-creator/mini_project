import { beforeEach, describe, expect, it } from 'vitest'
import {
  decisionWording,
  droppedSuggestionCount,
  keywordsHeard,
  newIdempotencyKey,
  nextQuestions,
  noteDroppedSuggestion,
  reasoningLines,
  resetDroppedSuggestionCount,
  sourceLine,
  suppressSuggestions,
} from './suggestion'
import { buildPayload, resolveDecision } from './decision'
import { calls } from './fixtures/calls'
import { rules } from './fixtures/rules'
import type { AiSuggestion } from './types'

const base = calls.find((c) => c.id === 'CALL-0142')!.suggestion as AiSuggestion

describe('traceability caps', () => {
  it('shows at most five reasoning lines and two next questions', () => {
    const s = { ...base, reasoning: ['1', '2', '3', '4', '5', '6', '7'], next_questions: ['a', 'b', 'c'] }
    expect(reasoningLines(s)).toHaveLength(5)
    expect(nextQuestions(s)).toEqual(['a', 'b'])
  })
  it('drops blanks and copes with missing fields', () => {
    expect(reasoningLines({ ...base, reasoning: ['  ', 'ok'] })).toEqual(['ok'])
    expect(reasoningLines(null)).toEqual([])
    expect(nextQuestions({ ...base, next_questions: undefined })).toEqual([])
  })
  it('keeps negated keywords, flagged, in order', () => {
    const s = { ...base, keywords: [{ term: 'chest pain', rule_ids: ['CHEST-D-01'], red_flag: false }, { term: 'collapse', rule_ids: [], red_flag: true, negated: true }] }
    expect(keywordsHeard(s).map((k) => [k.term, k.negated === true])).toEqual([['chest pain', false], ['collapse', true]])
  })
})

describe('source line', () => {
  it('prints the source as plain text and the review state', () => {
    const signed = rules.find((r) => r.reviewed_by)!
    const l = sourceLine(signed)
    expect(l.source).toBe(signed.source)
    expect(l.validated).toBe(true)
    expect(l.review).toContain('Reviewed by')
  })
  it('marks an unsigned rule as not clinically validated', () => {
    const unsigned = rules.find((r) => !r.reviewed_by)!
    expect(sourceLine(unsigned)).toMatchObject({ validated: false, review: 'Not yet reviewed' })
    expect(sourceLine({ source: 'x', reviewed_by: '  ', reviewed_on: null }).validated).toBe(false)
  })
})

describe('shadow mode', () => {
  beforeEach(resetDroppedSuggestionCount)
  it('suppresses suggestions for a dispatcher in shadow only', () => {
    expect(suppressSuggestions({ role: 'dispatcher', mode: 'shadow' })).toBe(true)
    expect(suppressSuggestions({ role: 'dispatcher', mode: 'assist' })).toBe(false)
    expect(suppressSuggestions({ role: 'researcher', mode: 'shadow' })).toBe(false)
    expect(suppressSuggestions(null)).toBe(false)
  })
  it('counts drops as a bare number', () => {
    noteDroppedSuggestion()
    noteDroppedSuggestion()
    expect(droppedSuggestionCount()).toBe(2)
    expect(typeof droppedSuggestionCount()).toBe('number')
  })
})

describe('decision wording', () => {
  it('records, and says no ambulance is sent, when CAD is off', () => {
    const w = decisionWording(false)
    expect(w.button).toBe('Record decision')
    expect(w.confirmTitle('E', 'Immediate')).toBe('Record level E (Immediate)?')
    expect(w.confirmNote).toBe('This does not send an ambulance.')
    expect(w.done).toBe('Recorded')
  })
  it('dispatches, and reports Sent, when CAD is on', () => {
    const w = decisionWording(true)
    expect(w.button).toBe('Dispatch')
    expect(w.confirmNote).toBeUndefined()
    expect(w.done).toBe('Sent')
    expect(w.failed).toMatch(/^Failed/)
  })
})

describe('idempotency', () => {
  it('makes a fresh key each time and carries it on the payload', () => {
    expect(newIdempotencyKey()).not.toBe(newIdempotencyKey())
    const s = { ...base, handoff: false } as AiSuggestion
    const r = resolveDecision({ mode: 'change', level: 'E', reason: 'Caller reports arrest' }, s)!
    const p = buildPayload('CALL-0142', 'DSP-1', r, 'Caller reports arrest', s, 'abc')
    expect(p.idempotency_key).toBe('abc')
  })
})
