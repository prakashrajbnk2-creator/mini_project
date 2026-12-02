import { describe, expect, it } from 'vitest'
import {
  NO_FILTERS,
  NOTE_MAX,
  agreementOf,
  canSaveReview,
  fieldCsv,
  filterFieldCalls,
  summaryView,
} from './field'
import { fieldCalls, fieldData, summarise, FIELD_MIN_COUNT } from './fixtures/field'
import { REVIEW_COLUMNS, CSV_BOM } from './studyExport'
import type { FieldCall } from './types'

const withReview = (c: FieldCall, over: Partial<NonNullable<FieldCall['review']>> = {}): FieldCall => ({
  ...c,
  review: { clinician_id: 'CLN-007', level: 'D', mark: 'appropriate', note: '', ms: 4200.6, ...over },
})

describe('agreement', () => {
  it('is agreed, differed or handed_off', () => {
    expect(agreementOf({ suggested_level: 'D', dispatcher_level: 'D' })).toBe('agreed')
    expect(agreementOf({ suggested_level: 'B', dispatcher_level: 'D' })).toBe('differed')
    expect(agreementOf({ suggested_level: null, dispatcher_level: 'E' })).toBe('handed_off')
  })
})

describe('filters', () => {
  it('passes everything with no filter', () => {
    expect(filterFieldCalls(fieldCalls, NO_FILTERS)).toHaveLength(fieldCalls.length)
  })
  it('filters by agreement', () => {
    const r = filterFieldCalls(fieldCalls, { ...NO_FILTERS, agreement: 'differed' })
    expect(r.length).toBeGreaterThan(0)
    expect(r.every((c) => agreementOf(c) === 'differed')).toBe(true)
  })
  it('filters to severe misses', () => {
    const r = filterFieldCalls(fieldCalls, { ...NO_FILTERS, severe: true })
    expect(r.map((c) => c.id)).toEqual(['FLD-0303', 'FLD-0311'])
  })
  it('filters by hand-off reason, and a call with two reasons matches either', () => {
    expect(filterFieldCalls(fieldCalls, { ...NO_FILTERS, reason: 'RED_FLAG' }).map((c) => c.id)).toEqual(['FLD-0305'])
    expect(filterFieldCalls(fieldCalls, { ...NO_FILTERS, reason: 'LOW_CONFIDENCE' }).map((c) => c.id)).toEqual(['FLD-0310'])
    expect(filterFieldCalls(fieldCalls, { ...NO_FILTERS, reason: 'CONFLICTING_ANSWERS' }).map((c) => c.id)).toEqual(['FLD-0310'])
  })
  it('combines filters with AND', () => {
    expect(filterFieldCalls(fieldCalls, { agreement: 'agreed', severe: true, reason: 'all' })).toEqual([])
  })
})

describe('summary strip', () => {
  it('shows counts at or above the backend threshold', () => {
    const v = summaryView(fieldData().summary, FIELD_MIN_COUNT)
    expect(v.kind).toBe('counts')
    if (v.kind === 'counts') {
      expect(v.items.map((i) => i.label)).toEqual(['Calls', 'Agreed', 'Differed', 'Hand-offs', 'Severe misses'])
      expect(v.items[0]!.value).toBe(fieldCalls.length)
    }
  })
  it('shows no number below the threshold', () => {
    const small = summarise(fieldCalls.slice(0, FIELD_MIN_COUNT - 1))
    expect(summaryView(small, FIELD_MIN_COUNT)).toEqual({ kind: 'too_few' })
    expect(summaryView(summarise(fieldCalls.slice(0, FIELD_MIN_COUNT)), FIELD_MIN_COUNT).kind).toBe('counts')
  })
  it('shows no number when the backend sent no threshold', () => {
    expect(summaryView(fieldData().summary, undefined)).toEqual({ kind: 'too_few' })
  })
  it('counts add up', () => {
    const s = fieldData().summary
    expect(s.agreed + s.differed + s.handed_off).toBe(s.total)
  })
})

describe('review form', () => {
  it('needs a level and a mark, and a note within the cap', () => {
    expect(canSaveReview({ level: null, mark: 'appropriate', note: '' })).toBe(false)
    expect(canSaveReview({ level: 'C', mark: null, note: '' })).toBe(false)
    expect(canSaveReview({ level: 'C', mark: 'not_appropriate', note: '' })).toBe(true)
    expect(canSaveReview({ level: 'C', mark: 'appropriate', note: 'x'.repeat(NOTE_MAX + 1) })).toBe(false)
  })
})

describe('field CSV', () => {
  it('uses the study ten columns and one row per reviewed call', () => {
    const calls = [fieldCalls[0]!, withReview(fieldCalls[2]!, { level: 'E', mark: 'not_appropriate', note: 'छाती में दर्द' }), withReview(fieldCalls[4]!)]
    const { csv, rows } = fieldCsv(calls)
    expect(rows).toBe(2)
    const lines = csv.split('\n')
    expect(lines[0]).toBe(REVIEW_COLUMNS.join(','))
    expect(lines).toHaveLength(3)
    expect(lines[1]).toBe('CLN-007,FLD-0303,B,CHEST-B-01,false,,E,not_appropriate,छाती में दर्द,4201')
    // A hand-off: no level, no rule, handed_off true, reason codes joined.
    expect(lines[2]).toBe('CLN-007,FLD-0305,,,true,RED_FLAG,D,appropriate,,4201')
  })
  it('has no rows when nothing is reviewed, and the byte-order mark is not inside the text', () => {
    expect(fieldCsv(fieldCalls).rows).toBe(0)
    expect(fieldCsv(fieldCalls).csv.startsWith(CSV_BOM)).toBe(false)
  })
})

describe('redaction', () => {
  it('carries nothing a clinician or researcher should not see', () => {
    const allowed = ['id', 'date', 'complaint', 'suggested_level', 'suggested_rule_id', 'dispatcher_level', 'severe_miss', 'reason_codes', 'review']
    for (const c of fieldCalls) expect(Object.keys(c).sort()).toEqual([...allowed].sort())
    const text = JSON.stringify(fieldData())
    for (const word of ['transcript', 'caller_number', 'location', 'gold', 'wer', 'B0', 'B1', 'B2', 'B3', 'system']) {
      expect(text).not.toContain(`"${word}`)
    }
    // A calendar day, never a time of day.
    expect(fieldCalls.every((c) => /^\d{4}-\d{2}-\d{2}$/.test(c.date))).toBe(true)
  })
})
