import { describe, expect, it } from 'vitest'
import { GRACE_MS, IDLE_MS, idleAction } from './idle'

describe('idleAction', () => {
  it('does nothing before the idle limit', () => {
    expect(idleAction(IDLE_MS - 1, 0, false, null)).toBe('none')
  })
  it('warns at the idle limit', () => {
    expect(idleAction(IDLE_MS, 0, false, null)).toBe('warn')
  })
  it('signs out only after the grace period', () => {
    expect(idleAction(IDLE_MS + GRACE_MS - 1, 0, false, IDLE_MS)).toBe('none')
    expect(idleAction(IDLE_MS + GRACE_MS, 0, false, IDLE_MS)).toBe('signout')
  })
  it('never warns or signs out during a live call', () => {
    expect(idleAction(IDLE_MS * 10, 0, true, null)).toBe('none')
    expect(idleAction(IDLE_MS * 10, 0, true, IDLE_MS)).toBe('none')
  })
})
