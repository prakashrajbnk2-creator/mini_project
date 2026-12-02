import { describe, expect, it } from 'vitest'
import type { ReviewAnswer, ReviewCase } from './types'
import { answered, handedOff } from './fixtures/suggest'
import { CSV_BOM, REVIEW_COLUMNS, csvBlob, reviewCsv, reviewRows, studyStats } from './studyExport'

const line = (id: string) => ({ id, speaker: 'caller' as const, text: 'x', at: 0 })

const cases: ReviewCase[] = [
  { id: 'RV-002', call_id: 'CALL-1', transcript: [line('a')], suggestion: handedOff(['RED_FLAG', 'LOW_CONFIDENCE'], 'AIR-E-01', 0.9, { phrases: ['swelling'] }), order: 2 },
  { id: 'RV-001', call_id: 'CALL-2', transcript: [line('b')], suggestion: answered('D', 'CHEST-D-01', 0.9, ['x']), order: 1 },
]

const answers: Record<string, ReviewAnswer> = {
  'RV-001': { case_id: 'RV-001', decision: 'override', reviewer_level: 'E', note: 'worse, "fast"', ms: 1200.4 },
  'RV-002': { case_id: 'RV-002', decision: 'handed_off', reviewer_level: 'E', note: '', ms: 800 },
}

describe('study export', () => {
  it('has the ten columns in the fixed order', () => {
    expect(REVIEW_COLUMNS).toHaveLength(10)
    expect(reviewCsv([]).split('\n')[0]).toBe(
      'reviewer_id,case_id,suggested_level,suggested_rule_id,handed_off,reason_code,reviewer_level,decision,note,ms',
    )
  })

  it('writes rows in card order and records a hand-off as handed_off with its reason codes', () => {
    const rows = reviewRows('rev-1', cases, answers)
    expect(rows.map((r) => r[1])).toEqual(['RV-001', 'RV-002'])
    expect(rows[1]).toEqual(['rev-1', 'RV-002', '', 'AIR-E-01', 'true', 'RED_FLAG;LOW_CONFIDENCE', 'E', 'handed_off', '', '800'])
    expect(rows[0]![4]).toBe('false')
  })

  it('quotes cells and neutralises formulas', () => {
    expect(reviewCsv([['r', 'c', '', '', 'false', '', 'A', 'override', '=SUM(A1)', '1']])).toContain("'=SUM(A1)")
    expect(reviewCsv([['r', 'c', '', '', 'false', '', 'A', 'override', 'a "b", c', '1']])).toContain('"a ""b"", c"')
  })

  it('leaves hand-offs out of the override rate', () => {
    expect(studyStats(Object.values(answers))).toEqual({ answered: 1, overrides: 1, handoffs: 1, rate: 1 })
    expect(studyStats([]).rate).toBeNull()
  })

  it('writes Indic text unchanged and quotes a cell with a carriage return', () => {
    const note = 'छाती में दर्द, ಎದೆ ನೋವು'
    const csv = reviewCsv([['r', 'c', '', '', 'false', '', 'A', 'override', note, '1']])
    expect(csv).toContain('"' + note + '"')
    expect(reviewCsv([['r', 'c', '', '', 'false', '', 'A', 'override', 'a\rb', '1']])).toContain('"a\rb"')
  })

  it('downloads as UTF-8 with a byte-order mark, and the text reads back intact', async () => {
    const note = 'छाती में दर्द ಎದೆ ನೋವು'
    const csv = reviewCsv([['r', 'c', '', '', 'false', '', 'A', 'override', note, '1']])
    const bytes = new Uint8Array(await csvBlob(csv).arrayBuffer())
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
    expect(csvBlob(csv).type).toBe('text/csv;charset=utf-8')
    const text = new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes)
    expect(text.startsWith(CSV_BOM)).toBe(true)
    expect(text.slice(1)).toBe(csv)
    expect(text).toContain(note)
    // The mark is added once, by the download helper, and never inside the CSV text itself.
    expect(csv.startsWith(CSV_BOM)).toBe(false)
  })
})
