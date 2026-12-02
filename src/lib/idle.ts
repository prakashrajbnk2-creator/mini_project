/* Idle sign-out. After IDLE_MS without input and with no live call, a dialog opens; if nobody
   answers within GRACE_MS the session ends. A live call never signs anyone out. */

export const IDLE_MS = 15 * 60_000
export const GRACE_MS = 60_000

export type IdleAction = 'none' | 'warn' | 'signout'

export function idleAction(now: number, lastInput: number, callActive: boolean, warnedAt: number | null): IdleAction {
  if (callActive) return 'none'
  if (warnedAt !== null) return now - warnedAt >= GRACE_MS ? 'signout' : 'none'
  return now - lastInput >= IDLE_MS ? 'warn' : 'none'
}
