import * as React from 'react'
import type { HealthKind } from './live'
import type { DeploymentMode } from './types'

/* Audio level words, failure lines and the rule for the device controls. Pure, plus a tiny store. */

/** Level word from dBFS. Heuristic bands; tune against real lines. */
export function levelWord(dbfs: number | null | undefined): 'No signal' | 'Silent' | 'Low' | 'Good' | 'Too loud' {
  if (dbfs === null || dbfs === undefined || !Number.isFinite(dbfs)) return 'No signal'
  if (dbfs < -50) return 'Silent'
  if (dbfs < -35) return 'Low'
  if (dbfs < -6) return 'Good'
  return 'Too loud'
}

export function meterPercent(dbfs: number | null | undefined): number {
  if (dbfs === null || dbfs === undefined || !Number.isFinite(dbfs)) return 0
  return Math.max(0, Math.min(100, ((dbfs + 60) / 60) * 100))
}

/** The device controls live in "Audio settings", shown in test mode or for adapters that need them. */
export function audioSettingsVisible(mode: DeploymentMode | undefined, adapterKind: string | undefined): boolean {
  return mode === 'test' || adapterKind === 'two_device' || adapterKind === 'bridge'
}

export type FailureId = 'audio_lost' | 'reconnecting' | 'asr_lagging' | 'assistant_unavailable'

export interface Failure {
  id: FailureId
  text: string
  /** At most one. Only audio loss has one, and only when the settings are there to open. */
  action?: 'open_audio_settings'
  actionLabel?: string
}

export interface HealthState {
  audio_lost: boolean
  asr_lagging: boolean
  assistant_unavailable: boolean
  reconnecting: boolean
}

export const NO_HEALTH: HealthState = { audio_lost: false, asr_lagging: false, assistant_unavailable: false, reconnecting: false }

/**
 * Active failure lines, most serious first. One line each, at most one action. These lines are
 * information only: they take no part in whether End call, the level selector or Dispatch work.
 */
export function failuresFor(h: HealthState, settingsVisible: boolean): Failure[] {
  const out: Failure[] = []
  if (h.audio_lost) {
    out.push({
      id: 'audio_lost',
      text: 'Audio lost. The assistant is not hearing the call.',
      ...(settingsVisible ? { action: 'open_audio_settings' as const, actionLabel: 'Open audio settings' } : {}),
    })
  }
  if (h.reconnecting) out.push({ id: 'reconnecting', text: 'Reconnecting. The last few seconds may be missing.' })
  if (h.asr_lagging) out.push({ id: 'asr_lagging', text: 'Transcription behind. Lines may arrive late.' })
  if (h.assistant_unavailable) out.push({ id: 'assistant_unavailable', text: 'Assistant unavailable. You can still choose a level and end the call.' })
  return out
}

export function applyHealth(h: HealthState, kind: HealthKind, active: boolean): HealthState {
  return h[kind] === active ? h : { ...h, [kind]: active }
}

/* ------------------------------ store (mock events and the call-event socket) ------------------------------ */

let state: HealthState = NO_HEALTH
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

export function publishHealth(kind: HealthKind, active: boolean): void {
  const next = applyHealth(state, kind, active)
  if (next === state) return
  state = next
  emit()
}

export function setReconnecting(active: boolean): void {
  if (state.reconnecting === active) return
  state = { ...state, reconnecting: active }
  emit()
}

/** End call and sign-out. */
export function clearHealth(): void {
  if (state === NO_HEALTH) return
  state = NO_HEALTH
  emit()
}

const subscribe = (cb: () => void) => {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

export function useHealth(): HealthState {
  return React.useSyncExternalStore(subscribe, () => state, () => state)
}

/** Mock only: `window.dispatchEvent(new CustomEvent('ta:health-event', { detail: { kind, active } }))`. */
export const MOCK_HEALTH_EVENT = 'ta:health-event'
