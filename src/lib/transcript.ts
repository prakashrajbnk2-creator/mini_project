import type { TranscriptLine } from './types'

/* Pure rules for the live transcript. Kept apart from the component so they test without a browser. */

const isFinal = (l: TranscriptLine) => l.final !== false

/**
 * Fold one transcript event into the list. A line is replaced by `id`, never appended twice.
 * A late partial never overwrites a line that is already final.
 */
export function applyTranscriptLine(lines: TranscriptLine[], line: TranscriptLine): TranscriptLine[] {
  const i = lines.findIndex((l) => l.id === line.id)
  if (i === -1) return [...lines, line]
  if (isFinal(lines[i]) && !isFinal(line)) return lines
  const next = lines.slice()
  next[i] = line
  return next
}

export function isPartial(line: TranscriptLine): boolean {
  return !isFinal(line)
}

/**
 * "Heard unclearly": the backend scored the line below its threshold. Nothing is marked when the
 * threshold or the score is missing, and a partial line is never marked (its score is not final).
 */
export function heardUnclearly(line: TranscriptLine, threshold: number | undefined): boolean {
  if (threshold === undefined || !isFinal(line)) return false
  const c = line.asr_confidence
  return typeof c === 'number' && c < threshold
}

/** The language tag shows only when the line differs from the call's main language. Compared on the primary subtag. */
export function langTagFor(line: TranscriptLine, main: string | undefined): string | null {
  if (!line.lang || !main) return null
  const base = (t: string) => t.toLowerCase().split('-')[0]
  return base(line.lang) === base(main) ? null : line.lang
}
