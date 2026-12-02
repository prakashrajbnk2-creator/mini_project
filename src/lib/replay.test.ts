import { describe, expect, it } from 'vitest'
import { applyEvent, canAccept, splitByPhrases, suggestionAfter } from './replay'
import { calls } from './fixtures/calls'
import { answered, handedOff } from './fixtures/suggest'

const byId = (id: string) => calls.find((c) => c.id === id)!

describe('replay', () => {
  it('has no suggestion before the first event', () => {
    expect(suggestionAfter(byId('CALL-0142'), 2)).toBeNull()
  })

  it('flips from an answer to a red-flag hand-off', () => {
    const call = byId('CALL-0147')
    const early = suggestionAfter(call, 3)
    expect(early?.handoff).toBe(false)
    expect(canAccept(early)).toBe(true)
    const late = suggestionAfter(call, 5)
    expect(late?.handoff).toBe(true)
    expect(late?.level).toBeNull()
    expect(late?.reason_codes).toContain('RED_FLAG')
    expect(canAccept(late)).toBe(false)
  })

  it('never lets an answer replace a hand-off by default', () => {
    const hand = handedOff(['RED_FLAG'], 'AIR-E-01', 0.9, { phrases: ['swelling'] })
    const ans = answered('D', 'CHEST-D-01', 0.95, ['x'])
    expect(applyEvent(hand, { after_turn: 9, suggestion: ans })).toBe(hand)
    expect(applyEvent(hand, { after_turn: 9, suggestion: ans, resolves_handoff: true })).toBe(ans)
  })

  it('refuses a resolving answer that is not itself verified', () => {
    const hand = handedOff(['LOW_CONFIDENCE'], null, 0.5)
    const bad = { ...answered('D', 'CHEST-D-01', 0.95, ['x']), red_flag_phrases: ['swelling'] }
    expect(applyEvent(hand, { after_turn: 9, suggestion: bad, resolves_handoff: true })).toBe(hand)
  })

  it('never enables Accept on a hand-off, whatever the confidence', () => {
    expect(canAccept(handedOff(['RED_FLAG'], 'AIR-E-01', 0.99, { phrases: ['swelling'] }))).toBe(false)
    expect(canAccept(handedOff(['MISSING_INFO'], 'CHEST-B-01', 0.99))).toBe(false)
  })

  it('splits phrases case-insensitively', () => {
    expect(splitByPhrases('Yes, there is Swelling here', ['swelling'])).toEqual([
      { text: 'Yes, there is ', flag: false },
      { text: 'Swelling', flag: true },
      { text: ' here', flag: false },
    ])
  })
})

describe('splitByPhrases with Indic scripts', () => {
  it('marks a whole Devanagari or Kannada phrase and leaves the rest of the line as it was', () => {
    const hi = 'मेरे पिताजी को सीने में दर्द है'
    expect(splitByPhrases(hi, ['सीने में दर्द'])).toEqual([
      { text: 'मेरे पिताजी को ', flag: false },
      { text: 'सीने में दर्द', flag: true },
      { text: ' है', flag: false },
    ])
    const kn = 'ನನ್ನ ತಂದೆಗೆ ಎದೆ ನೋವು ಇದೆ'
    const parts = splitByPhrases(kn, ['ಎದೆ ನೋವು'])
    expect(parts.filter((p) => p.flag).map((p) => p.text)).toEqual(['ಎದೆ ನೋವು'])
    expect(parts.map((p) => p.text).join('')).toBe(kn)
  })
})

