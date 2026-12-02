import type { Role } from './roles'
import type { Level } from './levels'

export type Theme = 'light' | 'dark'

/* ============================================================
   Levels live in `levels.ts` (A–E, E is the most urgent).
   Re-exported here so domain types read from one place.
   ============================================================ */

export type { Level }

export type CallStatus = 'live' | 'handoff' | 'closed'

/** Reason codes are uppercase on the wire; the UI adds labels. */
export type ReasonCode =
  | 'LOW_CONFIDENCE'
  | 'CITATION_FAILED'
  | 'RED_FLAG'
  | 'MISSING_INFO'
  | 'CONFLICTING_ANSWERS'

export const REASON_CODES: ReasonCode[] = [
  'LOW_CONFIDENCE',
  'CITATION_FAILED',
  'RED_FLAG',
  'MISSING_INFO',
  'CONFLICTING_ANSWERS',
]

export const REASON_LABELS: Record<ReasonCode, string> = {
  LOW_CONFIDENCE: 'Low confidence',
  CITATION_FAILED: 'Citation check failed',
  RED_FLAG: 'Red-flag word heard',
  MISSING_INFO: 'Missing information',
  CONFLICTING_ANSWERS: 'Conflicting answers',
}

/** One message in the caller/dispatcher transcript. */
export interface TranscriptLine {
  id: string
  speaker: 'caller' | 'dispatcher'
  text: string
  /** seconds from call start */
  at: number
  /** BCP-47 tag of the spoken language, e.g. "hi-IN". Missing means the call's main language. */
  lang?: string
  /** False while the recogniser may still change the text. Missing means final. */
  final?: boolean
  /** Recogniser confidence 0 to 1. Missing or null means the backend did not score the line. */
  asr_confidence?: number | null
}

/* ============================================================
   Protocol knowledge base — our own paraphrase.
   Rule IDs follow COMPLAINT-LEVEL-NN, e.g. CHEST-D-01.
   ============================================================ */

export type Complaint =
  | 'chest pain'
  | 'breathing problems'
  | 'cardiac arrest'
  | 'cardiac or respiratory arrest'
  | 'stroke'
  | 'unconscious or fainting'
  | 'seizure'
  | 'bleeding or trauma'
  | 'allergic reaction'
  | 'abdominal pain'
  | 'fall'
  | 'non-emergency or transport request'

export interface Rule {
  /** e.g. CHEST-D-01 */
  rule_id: string
  complaint: Complaint
  level: Level
  title: string
  /** Our own wording. Never MPDS card text. */
  paraphrase: string
  conditions: string[]
  key_questions: string[]
  red_flags: string[]
  response: string
  pre_arrival: string
  /** Where the wording was drawn from. Public guidance, cited by section. */
  source: string
  /** Null until a clinician has actually signed the rule. */
  reviewed_by: string | null
  reviewed_on: string | null
  version: string
  state: 'draft' | 'published'
}

export interface IndiaProtocolSource {
  doc_id: string
  title: string
  publisher: string
  url: string
  region: string
  language: string
  origin: string
  licence_status: string
  licence_notes: string
  verification: string
  verification_note: string
  usable_for: string
  notes: string
  section: string
  page: string
}

export interface IndiaProtocolEvidence {
  doc_id: string
  page: string
  section: string
  supports: string[]
  summary: string
  source: IndiaProtocolSource
}

export interface IndiaPreArrivalInstruction {
  pai_id: string
  applies_when: string
  steps: string[]
  screening_questions: string[]
  todo: string[]
  status: string
  source: IndiaProtocolSource
}

/** Draft-only records loaded from protocol-kb-india; never used for dispatch. */
export interface IndiaProtocolRule extends Rule {
  is_india_protocol: true
  complaint_id: string
  conditions_logic: 'all' | 'any'
  pre_arrival_ids: string[]
  pre_arrival_details: IndiaPreArrivalInstruction[]
  protocol_source: IndiaProtocolSource
  evidence: IndiaProtocolEvidence[]
  review_status: string
  region: 'IN'
  nas_category: string
  level_tier: { nas_tier: number; basis: string }
  level_within_tier: string
  escalate_to_rule_ids: string[]
  todo: string[]
}

/* ============================================================
   Systems B0–B3
   ============================================================ */

export type SystemId = 'B0' | 'B1' | 'B2' | 'B3'

export const SYSTEMS: SystemId[] = ['B0', 'B1', 'B2', 'B3']

export interface SystemInfo {
  id: SystemId
  name: string
  /** What it does, in the plan's words. */
  summary: string
  output: string
  model_version: string
  available: boolean
}

export interface CitationSupport {
  transcript_index: number
  text: string
}

export interface Citation {
  rule_id: string
  /** True when the cited rule exists in the KB and its conditions are supported. */
  verified: boolean
  supporting_sentences: CitationSupport[]
  checked_at?: string
}

/** Confidence channel provenance — the plan combines three signals. */
export interface ConfidenceParts {
  retrieval: number
  agreement: number
  verbalised: number
}

/** A word or phrase the backend matched in a caller line. */
export interface KeywordHit {
  term: string
  /** Protocol rules the term retrieved. */
  rule_ids: string[]
  red_flag: boolean
  /** The caller denied it ("no chest pain"). Shown struck through, with the word "negated". */
  negated?: boolean
}

export interface AiSuggestion {
  /** Which system produced this. */
  system: SystemId
  model_version: string
  latency_ms: number
  /** Null on a hand-off: the system does not propose a level (D4). */
  level: Level | null
  rule_id: string | null
  /** Calibrated. Backend must not send raw softmax here. */
  confidence: number
  /** Calibrated distribution over A–E. */
  probs: Partial<Record<Level, number>>
  confidence_parts?: ConfidenceParts
  /** clean | noisy */
  channel: 'clean' | 'noisy'
  noise_level: number
  wer: number | null
  /**
   * True when the system handed the call to a human. A red-flag word and a
   * failed citation check always set this, whatever the confidence (D7).
   * The console never enables Accept while this is true.
   */
  handoff: boolean
  reason_codes: ReasonCode[]
  /** Phrases the backend's red-flag scan matched in caller lines. Empty when none. */
  red_flag_phrases: string[]
  citation: Citation | null
  /** Expected cost per level, from the matrix. Optional: UI computes it. */
  costs?: Partial<Record<Level, number>>
  abstain_threshold: number
  note?: string
  updated_at: number
  /** Why the system chose this, one short line each. The console shows at most five. */
  reasoning?: string[]
  /** Questions to ask next. The console shows at most two. */
  next_questions?: string[]
  /** Keywords the backend heard, with negation. */
  keywords?: KeywordHit[]
}

/* ============================================================
   Cost matrix and evaluation
   ============================================================ */

/** 5×5: rows are the true level, columns the predicted level. */
export type CostMatrix = Record<Level, Record<Level, number>>

export const DEFAULT_COST_MATRIX: CostMatrix = {
  A: { A: 0, B: 1, C: 2, D: 3, E: 4 },
  B: { A: 5, B: 0, C: 1, D: 2, E: 3 },
  C: { A: 10, B: 5, C: 0, D: 1, E: 2 },
  D: { A: 15, B: 10, C: 5, D: 0, E: 1 },
  E: { A: 20, B: 15, C: 10, D: 5, E: 0 },
}

/**
 * One column of the Evaluation table. Every value is null until the backend
 * has scored the split; the screen shows a dash, never an estimate.
 */
export interface SystemMetrics {
  system: SystemId
  /** Share of calls the system answered (not handed off). */
  coverage: number | null
  /** Exact level match with gold, over answered calls. */
  accuracy: number | null
  under_triage_rate: number | null
  over_triage_rate: number | null
  /** Gold D or E predicted A or B. */
  severe_miss_count: number | null
  ece: number | null
  /** B2 and B3 only. */
  citation_validity: number | null
  hallucination_rate: number | null
  /** Positive = gold needs-human, or gold D or E. */
  escalation_precision: number | null
  escalation_recall: number | null
  clean_accuracy: number | null
  noisy_accuracy: number | null
  /** B3 only. Comes from the reviewer study export, answered cases only. */
  override_rate: number | null
  /** false until real results exist; the UI shows dashes instead of numbers */
  available: boolean
}

/** Measured word error rate per synthetic noise level. */
export type NoiseLevel = 1 | 2 | 3

export interface EvaluationSummary {
  systems: SystemMetrics[]
  wer_by_noise: Record<NoiseLevel, number | null>
}

export interface RiskCoveragePoint {
  coverage: number
  risk: number
}

/* ============================================================
   Calls
   ============================================================ */

/** One precomputed suggestion event, as the backend stream would send it. */
export interface ReplayEntry {
  /** Number of transcript turns spoken when this event arrives. */
  after_turn: number
  suggestion: AiSuggestion
  /**
   * An answered suggestion never replaces a hand-off unless the fixture says
   * so here, and the new suggestion is itself verified and red-flag-free.
   */
  resolves_handoff?: boolean
}

export type DecisionKind = 'accept' | 'override' | 'takeover' | 'handed_off'

export interface FinalDecision {
  decision: DecisionKind
  final_level: Level
  suggested_level: Level | null
  log_id: string
}

/** What the dispatcher routes receive. Gold labels are never part of this type. */
export interface Call {
  id: string
  scenario_id: string
  status: CallStatus
  complaint: Complaint | null
  started_at: string
  duration_s: number
  transcript: TranscriptLine[]
  /** The latest suggestion. Null until the first event arrives. */
  suggestion: AiSuggestion | null
  /** Timed suggestion events. The screen replays them against the transcript. */
  replay_suggestions: ReplayEntry[]
  final_decision?: FinalDecision
  /** False only for a real call. Missing means a simulated or team-placed test call. */
  test_call?: boolean
  /** The call's main language. Missing means the first language the session lists. */
  lang?: string
}

export interface DispatchLogEntry {
  id: string
  call_id: string
  at: string
  decision: DecisionKind
  level: Level
  /** Level the system proposed. Null on a hand-off. */
  suggested_level: Level | null
  override_reason?: string
  system: SystemId
}

/* ============================================================
   Reviewer study
   ============================================================ */

/** `handed_off` is a hand-off card the reviewer levelled; it never counts as an override (D5). */
export type ReviewDecision = 'accept' | 'override' | 'handed_off'

export interface ReviewCase {
  id: string
  call_id: string
  transcript: TranscriptLine[]
  suggestion: AiSuggestion
  /** order presented to the reviewer, fixed at export time */
  order: number
}

export interface ReviewAnswer {
  case_id: string
  decision: ReviewDecision
  reviewer_level: Level
  note: string
  ms: number
}

/** Ground truth for a dataset scenario. Imported only by research code, never by dispatcher routes. */
export interface GoldLabel {
  gold_level: Level
  gold_rule_id: string
  red_flag: boolean
  needs_human: boolean
}

/* ============================ session and deployment ============================ */

/** What the server says is running. `test` is team-placed calls and replay; the rest touch real calls. */
export type DeploymentMode = 'test' | 'shadow' | 'assist' | 'live'

/** The server's view of who is signed in. Role and mode come from the server cookie, never from the browser. */
export interface Session {
  user: string
  role: Role
  deployment_mode: DeploymentMode
  region: string
  languages: string[]
  kb: { version: string; rules_total: number; rules_reviewed: number }
  cad_enabled: boolean
  /** True when the telephony adapter can answer a ringing call. Missing means it cannot. */
  can_answer?: boolean
  /** Telephony adapter kind, e.g. "two_device" or "bridge". Missing means one the console has no special controls for. */
  adapter_kind?: string
  /** Transcript lines scored below this are marked "Heard unclearly". Missing means no line is marked. */
  asr_confidence_threshold?: number
}

export type PresenceStatus = 'online' | 'away' | 'offline'

export interface PresenceMember {
  staff_id: string
  display_name: string
  role: Role
  status: PresenceStatus
  revision: number
}

export interface PresenceRoster {
  members: PresenceMember[]
  current_status: PresenceStatus
}

/* ============================================================
   Field review (clinicians and researchers)
   Redacted by the backend before it reaches the console: no transcript, caller number,
   location, ground-truth label, error rate or comparison-system name is ever part of these types.
   ============================================================ */

/** `handed_off`: the assistant gave no level, so there is nothing to agree with. */
export type FieldAgreement = 'agreed' | 'differed' | 'handed_off'

export type FieldMark = 'appropriate' | 'not_appropriate'

/** The signed-in user's own review of one call. */
export interface FieldReview {
  clinician_id: string
  level: Level
  mark: FieldMark
  note: string
  /** Time spent on the case, in milliseconds. */
  ms: number
}

export interface FieldCall {
  /** Redacted call id. */
  id: string
  /** Calendar day, YYYY-MM-DD. No time of day. */
  date: string
  complaint: Complaint | null
  /** Null when the assistant handed the call off. */
  suggested_level: Level | null
  suggested_rule_id: string | null
  /** The level the dispatcher recorded. */
  dispatcher_level: Level
  /** The backend's own definition of a severe miss. */
  severe_miss: boolean
  /** Why the assistant handed off. Empty when it answered. */
  reason_codes: ReasonCode[]
  /** The signed-in user's review, or null when they have not reviewed this call. */
  review: FieldReview | null
}

/** Counts only. */
export interface FieldSummary {
  total: number
  agreed: number
  differed: number
  handed_off: number
  severe_miss: number
}

export interface FieldReviewData {
  calls: FieldCall[]
  summary: FieldSummary
  /** Below this many calls the console shows no counts. Missing means the backend gave no threshold, so none are shown. */
  min_count?: number
}
