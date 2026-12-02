import { describe, expect, it } from 'vitest'
import { buildPayload, decisionReducer, initialDecision, resolveDecision, responseFor, type DecisionState } from './decision'
import { answered, handedOff } from './fixtures/suggest'
import { rules } from './mock'

const good = answered('D', 'CHEST-D-01', 0.91, ['x'])
const redFlag = handedOff(['RED_FLAG'], 'AIR-E-01', 0.99, { phrases: ['swelling'] })
const missing = handedOff(['MISSING_INFO'], 'CHEST-B-01', 0.54)
const st = (s: Partial<DecisionState>): DecisionState => ({ ...initialDecision, ...s })

describe('resolveDecision', () => {
  it('resolves nothing until something is chosen', () => {
    expect(resolveDecision(initialDecision, good)).toBeNull()
    expect(resolveDecision(initialDecision, redFlag)).toBeNull()
    expect(resolveDecision(initialDecision, null)).toBeNull()
  })

  it('accepts only a confident, verified, red-flag-free suggestion', () => {
    expect(resolveDecision(st({ mode: 'accept', level: 'D' }), good)).toMatchObject({ kind: 'accept', level: 'D' })
    // A stale accept (the suggestion changed level) resolves to nothing.
    expect(resolveDecision(st({ mode: 'accept', level: 'C' }), good)).toBeNull()
    // Accept never resolves on a hand-off, whatever the confidence.
    expect(resolveDecision(st({ mode: 'accept', level: 'E' }), redFlag)).toBeNull()
    expect(resolveDecision(st({ mode: 'accept', level: 'B' }), missing)).toBeNull()
  })

  it('logs a hand-off pick as handed_off with no suggested level', () => {
    expect(resolveDecision(st({ mode: 'change', level: 'E' }), redFlag)).toEqual({
      kind: 'handed_off',
      level: 'E',
      suggested: null,
      needsReason: false,
    })
    expect(resolveDecision(st({ level: 'C' }), missing)?.kind).toBe('handed_off')
  })

  it('needs a reason of 8+ characters for an override', () => {
    const short = resolveDecision(st({ mode: 'change', level: 'E', reason: 'too low' }), good)
    expect(short).toMatchObject({ kind: 'override', needsReason: true })
    const ok = resolveDecision(st({ mode: 'change', level: 'E', reason: 'Caller reports arrest' }), good)
    expect(ok).toMatchObject({ kind: 'override', needsReason: false })
    expect(resolveDecision(st({ mode: 'change', level: 'E', reason: '   padded  ' }), good)?.needsReason).toBe(true)
  })

  it('treats choosing the suggested level in Change level as an accept', () => {
    expect(resolveDecision(st({ mode: 'change', level: 'D' }), good)).toMatchObject({ kind: 'accept', needsReason: false })
  })

  it('logs a takeover without a reason', () => {
    expect(resolveDecision(st({ mode: 'takeover', level: 'B' }), good)).toMatchObject({
      kind: 'takeover',
      suggested: 'D',
      needsReason: false,
    })
    expect(resolveDecision(st({ mode: 'takeover', level: 'B' }), redFlag)).toMatchObject({ suggested: null })
  })
})

describe('reducer', () => {
  it('starts Change level and Take over with nothing picked', () => {
    const picked = decisionReducer(initialDecision, { type: 'accept', level: 'D' })
    expect(decisionReducer(picked, { type: 'change' })).toEqual(st({ mode: 'change' }))
    expect(decisionReducer(picked, { type: 'takeover' })).toEqual(st({ mode: 'takeover' }))
    expect(decisionReducer(picked, { type: 'reset' })).toEqual(initialDecision)
  })
})

describe('buildPayload', () => {
  it('builds the decision write without action ids', () => {
    const r = resolveDecision(st({ mode: 'change', level: 'E', reason: ' Caller reports arrest ' }), good)!
    const p = buildPayload('CALL-0142', 'DSP-1042', r, ' Caller reports arrest ', good, 'key-1')
    expect(p).toEqual({
      call_id: 'CALL-0142',
      system: 'B3',
      decision: 'override',
      suggested_level: 'D',
      final_level: 'E',
      override_reason: 'Caller reports arrest',
      confirmed: true,
      dispatcher_id: 'DSP-1042',
      idempotency_key: 'key-1',
    })
  })

  it('refuses to build an accept for a hand-off', () => {
    const forged = { kind: 'accept', level: 'E', suggested: 'E', needsReason: false } as const
    expect(() => buildPayload('CALL-0143', 'DSP-1042', forged, '', redFlag, 'key-2')).toThrow()
  })
})

describe('responseFor', () => {
  const chestD = rules.find((r) => r.rule_id === 'CHEST-D-01')!
  it("uses the rule's text only when its level is the one sent", () => {
    expect(responseFor('D', chestD)).toBe('Advanced life support unit, lights and sirens')
    expect(responseFor('E', chestD)).toBe('Closest unit now, lights and sirens, advanced life support following')
    expect(responseFor('A', null)).toBe('Advice only, no unit sent')
  })
})
