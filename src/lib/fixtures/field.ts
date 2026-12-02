import type { FieldCall, FieldReviewData, FieldSummary, Level, ReasonCode } from '../types'
import { agreementOf } from '../field'

/* Redacted field calls. Simulated: every id and date is invented. Nothing here carries a transcript,
   a number, a place, a ground-truth label, an error rate or a comparison-system name. */

function call(
  n: number,
  date: string,
  complaint: FieldCall['complaint'],
  suggested: Level | null,
  rule: string | null,
  dispatcher: Level,
  opts: { severe?: boolean; reasons?: ReasonCode[] } = {},
): FieldCall {
  return {
    id: `FLD-${String(300 + n).padStart(4, '0')}`,
    date,
    complaint,
    suggested_level: suggested,
    suggested_rule_id: rule,
    dispatcher_level: dispatcher,
    severe_miss: opts.severe ?? false,
    reason_codes: opts.reasons ?? [],
    review: null,
  }
}

export const fieldCalls: FieldCall[] = [
  call(1, '2026-11-02', 'chest pain', 'D', 'CHEST-D-01', 'D'),
  call(2, '2026-11-02', 'abdominal pain', 'B', 'ABDO-B-01', 'B'),
  call(3, '2026-11-03', 'chest pain', 'B', 'CHEST-B-01', 'D', { severe: true }),
  call(4, '2026-11-03', 'bleeding or trauma', 'D', 'BLEED-D-01', 'E'),
  call(5, '2026-11-04', 'breathing problems', null, null, 'E', { reasons: ['RED_FLAG'] }),
  call(6, '2026-11-04', 'unconscious or fainting', 'C', 'FAINT-C-01', 'C'),
  call(7, '2026-11-05', 'abdominal pain', null, null, 'C', { reasons: ['MISSING_INFO'] }),
  call(8, '2026-11-05', 'allergic reaction', 'D', 'ALLERGIC-D-01', 'D'),
  call(9, '2026-11-06', 'chest pain', 'B', 'CHEST-B-01', 'C'),
  call(10, '2026-11-06', null, null, null, 'B', { reasons: ['LOW_CONFIDENCE', 'CONFLICTING_ANSWERS'] }),
  call(11, '2026-11-07', 'breathing problems', 'B', 'AIR-B-02', 'E', { severe: true }),
  call(12, '2026-11-07', 'unconscious or fainting', 'C', 'FAINT-C-01', 'C'),
  call(13, '2026-11-08', 'bleeding or trauma', null, null, 'D', { reasons: ['CITATION_FAILED'] }),
  call(14, '2026-11-09', 'abdominal pain', 'B', 'ABDO-B-01', 'B'),
]

export const FIELD_MIN_COUNT = 5

export function summarise(calls: FieldCall[]): FieldSummary {
  const by = (a: string) => calls.filter((c) => agreementOf(c) === a).length
  return {
    total: calls.length,
    agreed: by('agreed'),
    differed: by('differed'),
    handed_off: by('handed_off'),
    severe_miss: calls.filter((c) => c.severe_miss).length,
  }
}

export function fieldData(calls: FieldCall[] = fieldCalls): FieldReviewData {
  return { calls, summary: summarise(calls), min_count: FIELD_MIN_COUNT }
}
