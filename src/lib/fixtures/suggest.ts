import type { AiSuggestion, Citation, Level, ReasonCode } from '../types'
import { DEFAULT_COST_MATRIX } from '../types'
import { expectedCosts } from '../costs'
import { LEVELS } from '../levels'
import { SYSTEM_INFO } from '../systems'

/* Builders for B3 suggestion fixtures. Simulated values only. */

export const ABSTAIN_THRESHOLD = 1.5

function probsFor(level: Level, confidence: number): Partial<Record<Level, number>> {
  const idx = LEVELS.indexOf(level)
  const out: Partial<Record<Level, number>> = {}
  const remaining = Math.max(0, 1 - confidence)
  LEVELS.forEach((l, i) => {
    out[l] = i === idx ? confidence : remaining / Math.pow(2, Math.abs(i - idx))
  })
  const total = Object.values(out).reduce((a, b) => a + (b ?? 0), 0)
  for (const l of LEVELS) out[l] = Math.round(((out[l] ?? 0) / total) * 1000) / 1000
  return out
}

function citationFor(ruleId: string | null, verified: boolean, supporting: string[]): Citation | null {
  if (!ruleId) return null
  return {
    rule_id: ruleId,
    verified,
    supporting_sentences: supporting.map((text, i) => ({ transcript_index: i, text })),
    checked_at: 'simulated',
  }
}

interface Base {
  confidence: number
  noisy?: boolean
}

function base(b: Base): Pick<
  AiSuggestion,
  'system' | 'model_version' | 'latency_ms' | 'channel' | 'noise_level' | 'wer' | 'abstain_threshold' | 'updated_at'
> {
  return {
    system: 'B3',
    model_version: SYSTEM_INFO.B3.model_version,
    latency_ms: 812,
    channel: b.noisy ? 'noisy' : 'clean',
    noise_level: b.noisy ? 2 : 0,
    wer: b.noisy ? 0.19 : null,
    abstain_threshold: ABSTAIN_THRESHOLD,
    updated_at: 0,
  }
}

/** Answered: confident, citation verified, no red flag. Accept is enabled. */
export function answered(
  level: Level,
  ruleId: string,
  confidence: number,
  supporting: string[],
  opts: { noisy?: boolean } = {},
): AiSuggestion {
  const probs = probsFor(level, confidence)
  return {
    ...base({ confidence, noisy: opts.noisy }),
    level,
    rule_id: ruleId,
    confidence,
    probs,
    costs: expectedCosts(probs, DEFAULT_COST_MATRIX),
    handoff: false,
    reason_codes: [],
    red_flag_phrases: [],
    citation: citationFor(ruleId, true, supporting),
  }
}

/** Handed off: no level. `ruleId` is the closest rule, shown as plain text. */
export function handedOff(
  reasons: ReasonCode[],
  ruleId: string | null,
  confidence: number,
  opts: { phrases?: string[]; verified?: boolean; noisy?: boolean } = {},
): AiSuggestion {
  return {
    ...base({ confidence, noisy: opts.noisy }),
    level: null,
    rule_id: ruleId,
    confidence,
    probs: {},
    handoff: true,
    reason_codes: reasons,
    red_flag_phrases: opts.phrases ?? [],
    citation: citationFor(ruleId, opts.verified ?? true, []),
  }
}
