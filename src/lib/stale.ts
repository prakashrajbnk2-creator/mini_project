import * as React from 'react'

/**
 * Whether the cost matrix or the threshold changed after the last evaluation.
 * Module memory only: a page reload clears it, like the rest of the mock state.
 */
let stale = false
const listeners = new Set<() => void>()

export function markEvaluationStale(): void {
  if (stale) return
  stale = true
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useEvaluationStale(): boolean {
  return React.useSyncExternalStore(subscribe, () => stale)
}
