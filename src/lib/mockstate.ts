import type { AiSuggestion, Call, DispatchLogEntry } from './types'

/**
 * State the mock backend would keep between screens: the latest suggestion
 * each call has emitted, and which calls were dispatched. Module memory only,
 * so a page reload resets it. With a real backend, `/calls` carries this.
 */

const emitted = new Map<string, AiSuggestion>()
const closed = new Map<string, DispatchLogEntry>()

/**
 * The replay stands in for the backend stream; it reports each event here.
 * A hand-off is sticky: a later answered event never takes a call out of
 * "Needs you". Only a dispatch does.
 */
export function noteSuggestion(callId: string, s: AiSuggestion): void {
  if (emitted.get(callId)?.handoff && !s.handoff) return
  emitted.set(callId, s)
}

export function noteDispatch(entry: DispatchLogEntry): void {
  closed.set(entry.call_id, entry)
}

/**
 * The call as the backend would list it now. A live call that nobody has
 * opened shows its first suggestion; once its replay has run, the latest
 * event it emitted. A dispatched call is closed with its final decision.
 */
export function withState(call: Call): Call {
  const done = closed.get(call.id)
  const first = call.replay_suggestions[0]?.suggestion ?? null
  const suggestion = emitted.get(call.id) ?? (call.status === 'live' ? first : call.suggestion)
  if (!done) return { ...call, suggestion }
  return {
    ...call,
    suggestion,
    status: 'closed',
    final_decision: {
      decision: done.decision,
      final_level: done.level,
      suggested_level: done.suggested_level,
      log_id: done.id,
    },
  }
}

/** Test hook. */
export function resetMockState(): void {
  emitted.clear()
  closed.clear()
}
