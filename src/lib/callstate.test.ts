import { describe, expect, it } from 'vitest'
import { applyCallEvent, canSeeCallEvents, canSeeCallerInfo, maskNumber, ringingCalls, type Viewer } from './callstate'
import type { CallEvent } from './live'
import { countable, isTestCall, rowFor } from './queue'
import { calls } from './fixtures/calls'

const ev = (over: Partial<CallEvent> = {}): CallEvent => ({
  type: 'call',
  state: 'ringing',
  call_id: 'C-1',
  test_call: false,
  adapter: 'sip',
  at: '2026-11-10T09:00:00Z',
  location: { text: 'Near the bus stand, Hosur Road', accuracy_m: 40 },
  caller_number: '+91 98765 43210',
  ...over,
})
const dispatcherLive: Viewer = { role: 'dispatcher', mode: 'live' }

describe('masking and visibility', () => {
  it('keeps the last four digits and nothing else', () => {
    expect(maskNumber('+91 98765 43210')).toBe('•••• 3210')
    expect(maskNumber('12')).toBeNull()
  })
  it('lets only a dispatcher in assist or live see caller info', () => {
    expect(canSeeCallerInfo({ role: 'dispatcher', mode: 'assist' })).toBe(true)
    expect(canSeeCallerInfo({ role: 'dispatcher', mode: 'test' })).toBe(false)
    expect(canSeeCallerInfo({ role: 'researcher', mode: 'live' })).toBe(false)
    expect(canSeeCallerInfo({ role: 'reviewer', mode: 'live' })).toBe(false)
  })
  it('shows call events to nobody who works from a recording', () => {
    expect(canSeeCallEvents({ role: 'reviewer', mode: 'live' })).toBe(false)
    expect(canSeeCallEvents({ role: 'clinician', mode: 'live' })).toBe(false)
    expect(canSeeCallerInfo({ role: 'clinician', mode: 'live' })).toBe(false)
    expect(canSeeCallEvents({ role: 'dispatcher', mode: 'shadow' })).toBe(false)
    expect(canSeeCallEvents({ role: 'dispatcher', mode: 'test' })).toBe(true)
  })
})

describe('call events', () => {
  it('stores a masked number and the location for a dispatcher on a real call', () => {
    const [c] = applyCallEvent([], ev(), dispatcherLive, 1000)
    expect(c).toMatchObject({ state: 'ringing', number_masked: '•••• 3210', location: 'Near the bus stand, Hosur Road', accuracy_m: 40, ringing_since: 1000 })
    expect(JSON.stringify(c)).not.toContain('98765')
  })
  it('drops caller fields for a researcher and in test mode', () => {
    for (const v of [{ role: 'researcher', mode: 'live' }, { role: 'dispatcher', mode: 'test' }] as Viewer[]) {
      const [c] = applyCallEvent([], ev(), v, 1)
      expect(c).toMatchObject({ number_masked: null, location: null, accuracy_m: null })
    }
  })
  it('ignores events for a reviewer', () => {
    expect(applyCallEvent([], ev(), { role: 'reviewer', mode: 'live' }, 1)).toEqual([])
  })
  it('keeps the ring start across repeated ringing events and clears it on answer', () => {
    const a = applyCallEvent([], ev(), dispatcherLive, 1000)
    const b = applyCallEvent(a, ev(), dispatcherLive, 5000)
    expect(b[0]!.ringing_since).toBe(1000)
    const c = applyCallEvent(b, ev({ state: 'answered', location: undefined, caller_number: undefined }), dispatcherLive, 6000)
    expect(c[0]).toMatchObject({ state: 'answered', ringing_since: null, number_masked: '•••• 3210' })
    expect(ringingCalls(c)).toEqual([])
  })
  it('drops number and location when the call ends, and a late event does not revive it', () => {
    const a = applyCallEvent([], ev({ state: 'answered' }), dispatcherLive, 1)
    const ended = applyCallEvent(a, ev({ state: 'ended', location: undefined, caller_number: undefined }), dispatcherLive, 2)
    expect(ended[0]).toMatchObject({ state: 'ended', number_masked: null, location: null })
    expect(applyCallEvent(ended, ev({ state: 'answered' }), dispatcherLive, 3)).toBe(ended)
  })
  it('carries the recording flag and retention', () => {
    const [c] = applyCallEvent([], ev({ recording: true, retention_days: 30 }), dispatcherLive, 1)
    expect(c).toMatchObject({ recording: true, retention_days: 30 })
  })
})

describe('queue counts', () => {
  const rows = calls.map(rowFor)
  it('treats a call as a test call unless the backend says otherwise', () => {
    expect(isTestCall(calls[0]!)).toBe(true)
    expect(isTestCall({ ...calls[0]!, test_call: false })).toBe(false)
  })
  it('hides test calls from dispatcher counts in assist and live only', () => {
    expect(countable(rows, 'assist')).toHaveLength(0)
    expect(countable(rows, 'live')).toHaveLength(0)
    expect(countable(rows, 'test')).toHaveLength(rows.length)
  })
})
