import { beforeEach, describe, expect, it } from 'vitest'
import { calls } from './fixtures/calls'
import { noteDispatch, noteSuggestion, resetMockState, withState } from './mockstate'
import { countRows, filterRows, rowFor, sortRows, timeLabel, waitingSeconds } from './queue'
import type { Call, DispatchLogEntry } from './types'

const listed = () => calls.map(withState).map(rowFor)
const byId = (id: string): Call => calls.find((c) => c.id === id)!

function dispatched(call_id: string, decision: DispatchLogEntry['decision'], level: DispatchLogEntry['level'], id: string): DispatchLogEntry {
  return { id, call_id, at: '10:00', decision, level, suggested_level: null, system: 'B3' }
}

beforeEach(resetMockState)

describe('call queue', () => {
  it('puts hand-offs under "Needs you" and nothing else', () => {
    const ids = filterRows(listed(), 'needs').map((r) => r.id).sort()
    expect(ids).toEqual(['CALL-0143', 'CALL-0144', 'CALL-0146', 'CALL-0148', 'CALL-0149', 'CALL-0150'])
    for (const r of filterRows(listed(), 'needs')) expect(r.level).toBeNull()
  })

  it('lists a red-flag hand-off as an ordinary hand-off with its reason', () => {
    const row = rowFor(withState(byId('CALL-0143')))
    expect(row.status).toBe('handoff')
    expect(row.reasons).toEqual(['RED_FLAG'])
  })

  it('shows an unopened live call with its first suggestion, not a hand-off', () => {
    const row = rowFor(withState(byId('CALL-0147')))
    expect(row.status).toBe('live')
    expect(row.level).toBe('C')
  })

  it('moves a live call to "Needs you" once its replay emits a hand-off', () => {
    const flip = byId('CALL-0147')
    for (const e of flip.replay_suggestions) noteSuggestion(flip.id, e.suggestion)
    const rows = listed()
    expect(filterRows(rows, 'needs').map((r) => r.id)).toContain('CALL-0147')
    expect(filterRows(rows, 'live').map((r) => r.id)).not.toContain('CALL-0147')
  })

  it('keeps a hand-off in "Needs you" when the replay restarts with an answered event', () => {
    const flip = byId('CALL-0147')
    for (const e of flip.replay_suggestions) noteSuggestion(flip.id, e.suggestion)
    noteSuggestion(flip.id, flip.replay_suggestions[0]!.suggestion)
    expect(rowFor(withState(flip)).status).toBe('handoff')
  })

  it('closes a dispatched call and records its final decision', () => {
    noteDispatch(dispatched('CALL-0142', 'accept', 'D', 'DL-0042'))
    const row = rowFor(withState(byId('CALL-0142')))
    expect(row.status).toBe('closed')
    expect(row.call.final_decision).toMatchObject({ final_level: 'D', log_id: 'DL-0042' })
    expect(filterRows(listed(), 'live').map((r) => r.id)).not.toContain('CALL-0142')
  })

  it('sorts hand-offs, then live by level (E first), then closed by most recent', () => {
    noteDispatch(dispatched('CALL-0144', 'handed_off', 'B', 'DL-0042'))
    const order = sortRows(listed()).map((r) => `${r.status}:${r.id}`)
    const groups = order.map((o) => o.split(':')[0])
    expect(groups).toEqual([...groups].sort((a, b) => ['handoff', 'live', 'closed'].indexOf(a!) - ['handoff', 'live', 'closed'].indexOf(b!)))
    // Closed: the call dispatched this session first, then older log IDs.
    expect(order.filter((o) => o.startsWith('closed')).map((o) => o.slice(7))).toEqual(['CALL-0144', 'CALL-0140', 'CALL-0139', 'CALL-0138'])
    // Live: C (CALL-0147) before B (CALL-0145) when D is closed out.
    noteDispatch(dispatched('CALL-0142', 'accept', 'D', 'DL-0043'))
    const live = sortRows(listed()).filter((r) => r.status === 'live').map((r) => r.id)
    expect(live).toEqual(['CALL-0147', 'CALL-0145'])
  })

  it('sorts live calls with the most urgent level first', () => {
    const live = sortRows(listed()).filter((r) => r.status === 'live').map((r) => `${r.id}:${r.level}`)
    expect(live).toEqual(['CALL-0142:D', 'CALL-0147:C', 'CALL-0145:B'])
  })

  it('puts the longest wait first among hand-offs', () => {
    const needs = sortRows(filterRows(listed(), 'needs'))
    const waits = needs.map((r) => r.waiting_s!)
    expect(waits).toEqual([...waits].sort((a, b) => b - a))
    expect(needs[0]!.id).toBe('CALL-0143')
  })

  it('counts each chip', () => {
    const c = countRows(listed())
    expect(c).toEqual({ needs: 6, live: 3, closed: 3, all: 12 })
  })

  it('shows time waiting for a hand-off and duration otherwise', () => {
    const rows = listed()
    expect(timeLabel(rows.find((r) => r.id === 'CALL-0143')!)).toBe('04:34 waiting')
    expect(timeLabel(rows.find((r) => r.id === 'CALL-0142')!)).toBe('00:38')
    expect(waitingSeconds(byId('CALL-0143'))).toBe(274)
  })

  it('never exposes gold fields on a listed call', () => {
    for (const c of calls.map(withState)) {
      expect(Object.keys(c).some((k) => k.startsWith('gold') || k === 'needs_human')).toBe(false)
    }
  })
})
