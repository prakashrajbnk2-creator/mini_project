import * as React from 'react'
import type { Role } from './roles'
import type { CallEvent, CallState } from './live'
import type { DeploymentMode } from './types'

/* In-memory state of the calls the telephony layer reports. Never written to storage or the URL.
   The full caller number is never kept: it is masked on arrival. Location and number are dropped
   as soon as the call ends or fails. */

export interface Viewer {
  role: Role
  mode: DeploymentMode
}

export interface CallInfo {
  call_id: string
  state: CallState
  test_call: boolean
  adapter: string
  /** Browser clock when the ringing event arrived. Null once the call is no longer ringing. */
  ringing_since: number | null
  location: string | null
  accuracy_m: number | null
  number_masked: string | null
  recording: boolean
  retention_days: number | null
}

/** Reviewers and clinicians never see call events; a dispatcher in shadow mode works as today and sees none either. */
export function canSeeCallEvents(v: Viewer): boolean {
  if (v.role === 'reviewer' || v.role === 'clinician') return false
  return !(v.role === 'dispatcher' && v.mode === 'shadow')
}

/** Location and number: the dispatcher, on real calls (assist, live). Test mode shows nothing real. */
export function canSeeCallerInfo(v: Viewer): boolean {
  return v.role === 'dispatcher' && (v.mode === 'assist' || v.mode === 'live')
}

/** Last four digits only. Fewer than four digits gives nothing rather than a leak. */
export function maskNumber(raw: string): string | null {
  const digits = raw.replace(/\D/g, '')
  return digits.length >= 4 ? `•••• ${digits.slice(-4)}` : null
}

const TERMINAL: CallState[] = ['ended', 'failed']
const KEEP = 20

export function applyCallEvent(prev: CallInfo[], ev: CallEvent, v: Viewer, now: number): CallInfo[] {
  if (!canSeeCallEvents(v)) return prev
  const old = prev.find((c) => c.call_id === ev.call_id)
  const terminal = TERMINAL.includes(ev.state)
  // A late event never revives a finished call.
  if (old && TERMINAL.includes(old.state) && !terminal) return prev

  const showInfo = canSeeCallerInfo(v) && !terminal
  const next: CallInfo = {
    call_id: ev.call_id,
    state: ev.state,
    test_call: ev.test_call,
    adapter: ev.adapter,
    ringing_since: ev.state === 'ringing' ? (old?.ringing_since ?? now) : null,
    location: showInfo ? (ev.location?.text ?? old?.location ?? null) : null,
    accuracy_m: showInfo ? (ev.location ? ev.location.accuracy_m : (old?.accuracy_m ?? null)) : null,
    number_masked: showInfo ? (ev.caller_number ? maskNumber(ev.caller_number) : (old?.number_masked ?? null)) : null,
    recording: ev.recording ?? old?.recording ?? false,
    retention_days: ev.retention_days ?? old?.retention_days ?? null,
  }
  const rest = prev.filter((c) => c.call_id !== ev.call_id)
  return [...rest, next].slice(-KEEP)
}

/* ------------------------------ store ------------------------------ */

let infos: CallInfo[] = []
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((l) => l())
}

export function publishCallEvent(ev: CallEvent, v: Viewer): void {
  const next = applyCallEvent(infos, ev, v, Date.now())
  if (next === infos) return
  infos = next
  emit()
}

/** Sign-out and End call: nothing about a call outlives the person's use of it. */
export function clearCalls(): void {
  if (infos.length === 0) return
  infos = []
  emit()
}

function subscribe(cb: () => void) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

export function useCallInfos(): CallInfo[] {
  return React.useSyncExternalStore(subscribe, () => infos, () => infos)
}

/** The live page uses the id "LIVE" until the backend assigns real ones: it follows the newest call. */
export function useCallInfo(callId: string): CallInfo | undefined {
  const all = useCallInfos()
  return all.find((c) => c.call_id === callId) ?? (callId === 'LIVE' ? all[all.length - 1] : undefined)
}

export function ringingCalls(all: CallInfo[]): CallInfo[] {
  return all.filter((c) => c.state === 'ringing')
}
