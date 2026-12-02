import * as React from 'react'

/* Which calls are open right now. The idle timer reads this so it never signs anyone out mid-call.
   Holds ids only, never anything from the call. */

const open = new Set<string>()
const listeners = new Set<() => void>()

export function setCallActive(key: string, active: boolean): void {
  const had = open.has(key)
  if (active === had) return
  if (active) open.add(key)
  else open.delete(key)
  listeners.forEach((l) => l())
}

export function hasActiveCall(): boolean {
  return open.size > 0
}

export function useHasActiveCall(): boolean {
  return React.useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    hasActiveCall,
    () => false,
  )
}
