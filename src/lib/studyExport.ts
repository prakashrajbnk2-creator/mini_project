import type { ReviewAnswer, ReviewCase } from './types'

/** Fixed column order of the study export. */
export const REVIEW_COLUMNS = [
  'reviewer_id',
  'case_id',
  'suggested_level',
  'suggested_rule_id',
  'handed_off',
  'reason_code',
  'reviewer_level',
  'decision',
  'note',
  'ms',
] as const

/** One export row, in REVIEW_COLUMNS order. Shared by the reviewer study and the field review. */
export function studyRow(f: {
  reviewerId: string
  caseId: string
  suggestedLevel: string | null
  ruleId: string | null
  handedOff: boolean
  reasonCodes: string[]
  reviewerLevel: string
  decision: string
  note: string
  ms: number
}): string[] {
  return [
    f.reviewerId,
    f.caseId,
    f.suggestedLevel ?? '',
    f.ruleId ?? '',
    String(f.handedOff),
    f.reasonCodes.join(';'),
    f.reviewerLevel,
    f.decision,
    f.note,
    String(Math.round(f.ms)),
  ]
}

/** One row per answered case, in card order. Several reason codes are joined with ";". */
export function reviewRows(
  reviewerId: string,
  cases: ReviewCase[],
  answers: Record<string, ReviewAnswer>,
): string[][] {
  return [...cases]
    .sort((a, b) => a.order - b.order)
    .flatMap((c) => {
      const a = answers[c.id]
      if (!a) return []
      const s = c.suggestion
      return [
        studyRow({
          reviewerId,
          caseId: c.id,
          suggestedLevel: s.level,
          ruleId: s.rule_id,
          handedOff: s.handoff,
          reasonCodes: s.reason_codes,
          reviewerLevel: a.reviewer_level,
          decision: a.decision,
          note: a.note,
          ms: a.ms,
        }),
      ]
    })
}

/** A cell starting with = + - or @ would run as a formula when the CSV opens in a spreadsheet. */
function cell(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

/** Excel opens a CSV as ANSI unless it starts with a byte-order mark, which turns Indic text into mojibake. */
export const CSV_BOM = '\uFEFF'

/** The file the user downloads: UTF-8 with a byte-order mark. The mark is added here, once, and not in `reviewCsv`. */
export function csvBlob(csv: string): Blob {
  return new Blob([CSV_BOM, csv], { type: 'text/csv;charset=utf-8' })
}

export function reviewCsv(rows: string[][]): string {
  return [[...REVIEW_COLUMNS], ...rows].map((r) => r.map(cell).join(',')).join('\n')
}

/**
 * Override rate over answered suggestions only. Hand-offs are counted
 * separately and never enter the denominator (D5).
 */
export function studyStats(answers: ReviewAnswer[]): {
  answered: number
  overrides: number
  handoffs: number
  rate: number | null
} {
  const answered = answers.filter((a) => a.decision !== 'handed_off')
  const overrides = answered.filter((a) => a.decision === 'override').length
  return {
    answered: answered.length,
    overrides,
    handoffs: answers.length - answered.length,
    rate: answered.length ? overrides / answered.length : null,
  }
}
