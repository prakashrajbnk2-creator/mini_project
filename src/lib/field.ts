import type { Level, ReasonCode, FieldAgreement, FieldCall, FieldMark, FieldSummary } from './types'
import { reviewCsv, studyRow } from './studyExport'

/* Pure rules for the field review screen. Kept apart from the components so they test without a browser. */

export const NOTE_MAX = 500

export const MARK_LABEL: Record<FieldMark, string> = {
  appropriate: 'Appropriate',
  not_appropriate: 'Not appropriate',
}

export const AGREEMENT_LABEL: Record<FieldAgreement, string> = {
  agreed: 'Agreed',
  differed: 'Differed',
  handed_off: 'Hand-off',
}

/** Whether the dispatcher's level matched the assistant's. A hand-off has no suggested level, so it is its own state. */
export function agreementOf(c: Pick<FieldCall, 'suggested_level' | 'dispatcher_level'>): FieldAgreement {
  if (c.suggested_level === null) return 'handed_off'
  return c.suggested_level === c.dispatcher_level ? 'agreed' : 'differed'
}

export interface FieldFilters {
  agreement: 'all' | FieldAgreement
  severe: boolean
  reason: 'all' | ReasonCode
}

export const NO_FILTERS: FieldFilters = { agreement: 'all', severe: false, reason: 'all' }

export function filterFieldCalls(calls: FieldCall[], f: FieldFilters): FieldCall[] {
  return calls.filter(
    (c) =>
      (f.agreement === 'all' || agreementOf(c) === f.agreement) &&
      (!f.severe || c.severe_miss) &&
      (f.reason === 'all' || c.reason_codes.includes(f.reason)),
  )
}

export type SummaryView =
  | { kind: 'too_few' }
  | { kind: 'counts'; items: { label: string; value: number }[] }

/** Counts-only strip. Below the backend's threshold, or with no threshold, no number is shown at all. */
export function summaryView(summary: FieldSummary, minCount: number | undefined): SummaryView {
  if (minCount === undefined || summary.total < minCount) return { kind: 'too_few' }
  return {
    kind: 'counts',
    items: [
      { label: 'Calls', value: summary.total },
      { label: 'Agreed', value: summary.agreed },
      { label: 'Differed', value: summary.differed },
      { label: 'Hand-offs', value: summary.handed_off },
      { label: 'Severe misses', value: summary.severe_miss },
    ],
  }
}

export interface ReviewDraft {
  level: Level | null
  mark: FieldMark | null
  note: string
}

export function canSaveReview(d: ReviewDraft): boolean {
  return d.level !== null && d.mark !== null && d.note.length <= NOTE_MAX
}

export interface FieldReviewPayload {
  call_id: string
  clinician_id: string
  level: Level
  mark: FieldMark
  note: string
  ms: number
  /** One per save; a retry reuses it so the backend can drop a duplicate. */
  idempotency_key: string
}

/**
 * The export reuses the study's ten columns, so one analysis reads both. For a field call:
 * `reviewer_id` is the clinician, `reviewer_level` their level and `decision` their mark
 * (appropriate or not_appropriate). A call the signed-in user has not reviewed has no row.
 */
export function fieldCsv(calls: FieldCall[]): { csv: string; rows: number } {
  const rows = calls.flatMap((c) =>
    c.review
      ? [
          studyRow({
            reviewerId: c.review.clinician_id,
            caseId: c.id,
            suggestedLevel: c.suggested_level,
            ruleId: c.suggested_rule_id,
            handedOff: c.suggested_level === null,
            reasonCodes: c.reason_codes,
            reviewerLevel: c.review.level,
            decision: c.review.mark,
            note: c.review.note,
            ms: c.review.ms,
          }),
        ]
      : [],
  )
  return { csv: reviewCsv(rows), rows: rows.length }
}
