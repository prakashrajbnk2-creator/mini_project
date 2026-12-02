import type { AiSuggestion, DeploymentMode, KeywordHit, Rule } from './types'
import type { Role } from './roles'

/* Pure rules for what the suggestion card shows besides the level: the reasoning, the keywords,
   the next questions and the rule's source line. Also the shadow-mode drop. */

export const MAX_REASONING_LINES = 5
export const MAX_NEXT_QUESTIONS = 2

const clean = (xs: string[] | undefined) => (xs ?? []).map((x) => x.trim()).filter(Boolean)

export function reasoningLines(s: AiSuggestion | null): string[] {
  return clean(s?.reasoning).slice(0, MAX_REASONING_LINES)
}

export function nextQuestions(s: AiSuggestion | null): string[] {
  return clean(s?.next_questions).slice(0, MAX_NEXT_QUESTIONS)
}

export function keywordsHeard(s: AiSuggestion | null): KeywordHit[] {
  return (s?.keywords ?? []).filter((k) => k.term.trim() !== '')
}

export interface SourceLine {
  /** The rule's source as plain text, e.g. "NELS manual, section x, page y". */
  source: string
  /** "Reviewed by X on D", or "Not yet reviewed". */
  review: string
  /** True only when a clinician has signed the rule. Unsigned rules carry the "Not clinically validated" tag. */
  validated: boolean
}

export function sourceLine(rule: Pick<Rule, 'source' | 'reviewed_by' | 'reviewed_on'>): SourceLine {
  const validated = rule.reviewed_by !== null && rule.reviewed_by.trim() !== ''
  return {
    source: rule.source,
    validated,
    review: validated ? `Reviewed by ${rule.reviewed_by}${rule.reviewed_on ? ` on ${rule.reviewed_on}` : ''}` : 'Not yet reviewed',
  }
}

/* ------------------------------ shadow mode ------------------------------ */

/** A dispatcher in shadow mode gets no suggestion event. Anyone else is unaffected. */
export function suppressSuggestions(v: { role: Role; mode: DeploymentMode } | null | undefined): boolean {
  return v?.role === 'dispatcher' && v.mode === 'shadow'
}

let dropped = 0

/** Counts a dropped event. Holds a number only: no transcript, no suggestion, no call id. */
export function noteDroppedSuggestion(): void {
  dropped += 1
}

export function droppedSuggestionCount(): number {
  return dropped
}

/** Test and sign-out only. */
export function resetDroppedSuggestionCount(): void {
  dropped = 0
}

/* ------------------------------ decision wording ------------------------------ */

/** With CAD off a decision is only recorded; nothing is sent to an ambulance service. */
export function decisionWording(cadEnabled: boolean) {
  return cadEnabled
    ? {
        button: 'Dispatch',
        pick: 'Dispatch · choose a level',
        confirmTitle: (level: string, word: string) => `Dispatch level ${level} (${word})?`,
        confirmNote: undefined as string | undefined,
        confirmButton: 'Confirm dispatch',
        done: 'Sent',
        failed: 'Failed. Nothing was sent.',
      }
    : {
        button: 'Record decision',
        pick: 'Record decision · choose a level',
        confirmTitle: (level: string, word: string) => `Record level ${level} (${word})?`,
        confirmNote: 'This does not send an ambulance.' as string | undefined,
        confirmButton: 'Record decision',
        done: 'Recorded',
        failed: 'Failed. Nothing was recorded.',
      }
}

/** One key per decision. A retry reuses it, so the backend can tell a retry from a second decision. */
export function newIdempotencyKey(): string {
  return globalThis.crypto?.randomUUID?.() ?? `k-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}
