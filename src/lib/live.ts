import type { AiSuggestion, KeywordHit, TranscriptLine } from './types'

/**
 * Live-call contract (frontend side). The backend streams these JSON events over one
 * WebSocket per session; the console sends 16 kHz mono PCM16 binary frames the other way.
 * Documented in INTEGRATION.md section 10.
 */
export interface NoiseReading {
  /** Speech-to-noise ratio in dB. Null until enough audio has been heard. */
  snr_db: number | null
  /** 0 clean, 1 to 3 as in the dataset's synthetic noise levels. */
  level: 0 | 1 | 2 | 3
  channel: 'clean' | 'noisy'
  source: 'browser' | 'backend'
  /** Which side of the call this reading is for. Missing means the caller. */
  leg?: AudioLeg
  /** Level in dBFS, -100 to 0. Missing when the backend sends no level. */
  dbfs?: number | null
}

export type AudioLeg = 'caller' | 'dispatcher'

/** Conditions the backend reports. `active: false` clears one. */
export type HealthKind = 'audio_lost' | 'asr_lagging' | 'assistant_unavailable'

export type { KeywordHit }

export type CallState = 'ringing' | 'answered' | 'held' | 'ended' | 'failed'

/** Telephony lifecycle. Caller fields are sent only for real calls; the console drops them for anyone but a dispatcher in assist or live mode. */
export interface CallEvent {
  type: 'call'
  seq?: number
  state: CallState
  call_id: string
  test_call: boolean
  adapter: string
  at: string
  location?: { text: string; accuracy_m: number | null }
  caller_number?: string
  recording?: boolean
  retention_days?: number
}

export type LiveEvent = (
  | CallEvent
  | { type: 'transcript'; line: TranscriptLine; final: boolean }
  | { type: 'noise'; reading: NoiseReading }
  | { type: 'keywords'; hits: KeywordHit[] }
  | { type: 'suggestion'; suggestion: AiSuggestion; reasoning: string[] }
  | { type: 'state'; state: 'ready' | 'source_connected' | 'source_lost' }
  | { type: 'health'; kind: HealthKind; active: boolean }
  ) & { seq: number }

export type LiveRole = 'source' | 'viewer' | 'both'

export const LIVE_WS: string = import.meta.env.VITE_LIVE_WS ?? ''

/** Default: same host, port 8000, so a phone that opened the console over the LAN reaches the PC. */
export function liveUrl(session: string, role: LiveRole, after?: number): string {
  const base =
    LIVE_WS || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.hostname}:8000/ws/live`
  const params = new URLSearchParams({ session, role })
  if (after !== undefined && after >= 0) params.set('after', String(after))
  return `${base}?${params}`
}

/** Heuristic thresholds. Replace with the measured WER-per-level mapping once the noise pipeline has run. */
export function classifyNoise(snr: number | null): Pick<NoiseReading, 'level' | 'channel'> {
  if (snr === null) return { level: 0, channel: 'clean' }
  const level = snr >= 20 ? 0 : snr >= 12 ? 1 : snr >= 6 ? 2 : 3
  return { level, channel: snr >= 12 ? 'clean' : 'noisy' }
}

export const NOISE_LABEL = ['Clean', 'Slightly noisy', 'Noisy', 'Very noisy'] as const
