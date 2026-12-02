import { describe, expect, it } from 'vitest'
import { applyTranscriptLine, heardUnclearly, isPartial, langTagFor } from './transcript'
import type { TranscriptLine } from './types'

const line = (over: Partial<TranscriptLine> = {}): TranscriptLine => ({ id: 'a', speaker: 'caller', text: 'help', at: 1, ...over })

describe('applyTranscriptLine', () => {
  it('replaces a partial by id when the final arrives, never appends', () => {
    let l = applyTranscriptLine([], line({ text: 'my fath', final: false }))
    l = applyTranscriptLine(l, line({ text: 'my father', final: false }))
    l = applyTranscriptLine(l, line({ text: 'my father is ill', final: true }))
    expect(l).toHaveLength(1)
    expect(l[0]).toMatchObject({ text: 'my father is ill', final: true })
  })
  it('keeps order and appends a new id', () => {
    const l = applyTranscriptLine([line()], line({ id: 'b', at: 2 }))
    expect(l.map((x) => x.id)).toEqual(['a', 'b'])
  })
  it('ignores a late partial for a line that is already final', () => {
    const base = [line({ final: true, text: 'done' })]
    expect(applyTranscriptLine(base, line({ final: false, text: 'do' }))).toBe(base)
  })
  it('treats a missing final flag as final', () => {
    expect(isPartial(line())).toBe(false)
    expect(isPartial(line({ final: false }))).toBe(true)
  })
})

describe('heardUnclearly', () => {
  it('marks only lines under the backend threshold', () => {
    expect(heardUnclearly(line({ asr_confidence: 0.4 }), 0.6)).toBe(true)
    expect(heardUnclearly(line({ asr_confidence: 0.6 }), 0.6)).toBe(false)
    expect(heardUnclearly(line({ asr_confidence: 0.9 }), 0.6)).toBe(false)
  })
  it('marks nothing without a threshold, a score, or a final line', () => {
    expect(heardUnclearly(line({ asr_confidence: 0.1 }), undefined)).toBe(false)
    expect(heardUnclearly(line({ asr_confidence: null }), 0.6)).toBe(false)
    expect(heardUnclearly(line(), 0.6)).toBe(false)
    expect(heardUnclearly(line({ asr_confidence: 0.1, final: false }), 0.6)).toBe(false)
  })
})

describe('langTagFor', () => {
  it('shows a tag only when the language differs from the main one', () => {
    expect(langTagFor(line({ lang: 'hi-IN' }), 'en-IN')).toBe('hi-IN')
    expect(langTagFor(line({ lang: 'en-US' }), 'en-IN')).toBeNull()
    expect(langTagFor(line({ lang: 'en-IN' }), 'en-IN')).toBeNull()
  })
  it('shows nothing when either side is unknown', () => {
    expect(langTagFor(line(), 'en-IN')).toBeNull()
    expect(langTagFor(line({ lang: 'kn-IN' }), undefined)).toBeNull()
  })
})

describe('Indic transcript lines', () => {
  const hi = 'मेरे पिताजी को सीने में दर्द है'
  const kn = 'ನನ್ನ ತಂದೆಗೆ ಎದೆ ನೋವು ಇದೆ'

  it('keeps Devanagari and Kannada text exactly as received, and replaces a partial by id', () => {
    let l = applyTranscriptLine([], line({ id: 'h', text: 'मेरे पिता', final: false, lang: 'hi-IN' }))
    l = applyTranscriptLine(l, line({ id: 'h', text: hi, final: true, lang: 'hi-IN' }))
    l = applyTranscriptLine(l, line({ id: 'k', text: kn, lang: 'kn-IN', at: 2 }))
    expect(l.map((x) => x.text)).toEqual([hi, kn])
  })

  it('tags a line only when its language differs from the call language', () => {
    expect(langTagFor(line({ lang: 'hi-IN' }), 'en-IN')).toBe('hi-IN')
    expect(langTagFor(line({ lang: 'kn-IN' }), 'kn')).toBeNull()
  })
})

