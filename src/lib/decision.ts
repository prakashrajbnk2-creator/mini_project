import type { AiSuggestion, DecisionKind, Level } from './types'
import { levelResponse } from './levels'
import { canAccept } from './replay'
import type { DispatchPayload } from './api'

/**
 * What the dispatcher has picked so far on the call screen. Pure logic: the
 * components render from this, so the rules are testable without a browser.
 */

export const MIN_REASON = 8

export type Mode = 'none' | 'accept' | 'change' | 'takeover'

export interface DecisionState {
  mode: Mode
  /** Accept: the level that was accepted. Change and takeover: the level picked. */
  level: Level | null
  reason: string
}

export const initialDecision: DecisionState = { mode: 'none', level: null, reason: '' }

export type DecisionAction =
  | { type: 'accept'; level: Level }
  | { type: 'change' }
  | { type: 'takeover' }
  | { type: 'level'; level: Level }
  | { type: 'reason'; text: string }
  | { type: 'reset' }

export function decisionReducer(s: DecisionState, a: DecisionAction): DecisionState {
  switch (a.type) {
    case 'accept':
      return { mode: 'accept', level: a.level, reason: '' }
    case 'change':
      return s.mode === 'change' ? s : { mode: 'change', level: null, reason: '' }
    case 'takeover':
      return s.mode === 'takeover' ? s : { mode: 'takeover', level: null, reason: '' }
    case 'level':
      return { ...s, level: a.level }
    case 'reason':
      return { ...s, reason: a.text }
    case 'reset':
      return initialDecision
  }
}

export function reasonValid(reason: string): boolean {
  return reason.trim().length >= MIN_REASON
}

/** The level the AI proposes, or null when it answered nothing or handed off. */
export function suggestedLevel(s: AiSuggestion | null): Level | null {
  return s && !s.handoff ? s.level : null
}

export interface Resolved {
  kind: DecisionKind
  level: Level
  suggested: Level | null
  /** Override only: a reason of 8 or more characters is still missing. */
  needsReason: boolean
}

/**
 * The decision the dispatcher would send right now, or null while nothing is
 * chosen. `accept` is only ever produced for an answered, verified, red-flag-free
 * suggestion, so a hand-off can never resolve to it.
 */
export function resolveDecision(state: DecisionState, s: AiSuggestion | null): Resolved | null {
  if (!s) return null
  const suggested = suggestedLevel(s)

  if (state.mode === 'takeover') {
    return state.level ? { kind: 'takeover', level: state.level, suggested, needsReason: false } : null
  }
  if (s.handoff) {
    // The dispatcher always chooses on a hand-off; it is logged as handed_off, not as an override.
    return state.level && state.mode !== 'accept'
      ? { kind: 'handed_off', level: state.level, suggested: null, needsReason: false }
      : null
  }
  if (state.mode === 'accept') {
    return canAccept(s) && s.level !== null && state.level === s.level
      ? { kind: 'accept', level: s.level, suggested: s.level, needsReason: false }
      : null
  }
  if (state.mode === 'change' && state.level) {
    if (state.level === suggested && canAccept(s)) {
      return { kind: 'accept', level: state.level, suggested, needsReason: false }
    }
    return { kind: 'override', level: state.level, suggested, needsReason: !reasonValid(state.reason) }
  }
  return null
}

/** Response line shown in the confirmation: the rule's own text only when its level is the one sent. */
export function responseFor(level: Level, rule: { level: Level; response: string } | null | undefined): string {
  const text = rule && rule.level === level ? rule.response : levelResponse(level)
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function buildPayload(
  callId: string,
  dispatcherId: string,
  r: Resolved,
  reason: string,
  s: AiSuggestion | null,
  idempotencyKey: string,
): DispatchPayload {
  if (r.kind === 'accept' && !canAccept(s)) {
    throw new Error('A hand-off or an unverified suggestion cannot be accepted.')
  }
  if (r.kind === 'override' && !reasonValid(reason)) {
    throw new Error('An override needs a reason of at least 8 characters.')
  }
  return {
    call_id: callId,
    system: 'B3',
    decision: r.kind,
    suggested_level: r.suggested,
    final_level: r.level,
    ...(r.kind === 'override' ? { override_reason: reason.trim() } : {}),
    confirmed: true,
    dispatcher_id: dispatcherId,
    idempotency_key: idempotencyKey,
  }
}
