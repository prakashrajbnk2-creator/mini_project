import type { AiSuggestion, Call, ReplayEntry, TranscriptLine } from './types'

/**
 * Replay of a dataset case. Transcript lines carry their own timestamps and
 * suggestions come from the fixture's timed list, as the backend stream would
 * send them. Nothing here changes a number.
 */

/** Replay clock runs this many times faster than the wall clock. */
export const REPLAY_SPEED = 4

/** Transcript lines spoken at or before `clock` seconds. */
export function linesAt(transcript: TranscriptLine[], clock: number): TranscriptLine[] {
  return transcript.filter((l) => l.at <= clock)
}

/**
 * Whether Accept may be enabled. The card renders from `handoff`; the extra
 * checks make sure a malformed event can never open an Accept path.
 */
export function canAccept(s: AiSuggestion | null): boolean {
  return (
    s !== null &&
    !s.handoff &&
    s.level !== null &&
    s.red_flag_phrases.length === 0 &&
    s.citation?.verified === true
  )
}

/**
 * Fold one suggestion event into the current suggestion.
 * - Any hand-off replaces whatever is shown.
 * - An answered event may replace an earlier answer.
 * - An answered event never replaces a hand-off, unless the fixture marks it
 *   `resolves_handoff` and the event is itself verified, confident and red-flag-free.
 */
export function applyEvent(current: AiSuggestion | null, entry: ReplayEntry): AiSuggestion | null {
  const next = entry.suggestion
  if (next.handoff) return next
  if (current?.handoff) {
    return entry.resolves_handoff === true && canAccept(next) ? next : current
  }
  return next
}

/** The suggestion in force after `turns` transcript turns. */
export function suggestionAfter(call: Call, turns: number): AiSuggestion | null {
  let current: AiSuggestion | null = null
  for (const entry of call.replay_suggestions) {
    if (entry.after_turn <= turns) current = applyEvent(current, entry)
  }
  return current
}

/** Matched phrases, case-insensitive, against caller lines only. */
export function splitByPhrases(text: string, phrases: string[]): { text: string; flag: boolean }[] {
  const wanted = phrases.map((p) => p.trim()).filter(Boolean)
  if (wanted.length === 0) return [{ text, flag: false }]
  const escaped = wanted.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const re = new RegExp(`(${escaped.join('|')})`, 'gi')
  const out: { text: string; flag: boolean }[] = []
  let last = 0
  for (const m of text.matchAll(re)) {
    const at = m.index ?? 0
    if (at > last) out.push({ text: text.slice(last, at), flag: false })
    out.push({ text: m[0], flag: true })
    last = at + m[0].length
  }
  if (last < text.length) out.push({ text: text.slice(last), flag: false })
  return out.length ? out : [{ text, flag: false }]
}

export function clockLabel(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}
