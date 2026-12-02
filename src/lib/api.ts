import * as mock from './mock'
import { noteDispatch, withState } from './mockstate'
import { EP } from './endpoints'
import { caseRows, type CaseRow } from './fixtures/cases'
import { fieldCalls, fieldData } from './fixtures/field'
import type { FieldReview, FieldReviewData } from './types'
import type { FieldReviewPayload } from './field'
import { mockClearSession, mockReadSession, mockWriteSession } from './mocksession'
import { heartbeatMockPresence, markMockOffline, mockPresenceSnapshot, registerMockPresence, setMockPresence } from './mockpresence'
import { createWriteContext, type WriteContext } from './resilience'
import type { Role } from './roles'
import type {
  AiSuggestion,
  Call,
  CostMatrix,
  EvaluationSummary,
  DecisionKind,
  DispatchLogEntry,
  Level,
  IndiaProtocolRule,
  ReviewCase,
  RiskCoveragePoint,
  Rule,
  Session,
  SystemId,
  TranscriptLine,
  PresenceRoster,
  PresenceStatus,
} from './types'

/* ==================================================================
   Data layer.

   VITE_USE_MOCK=true (default) resolves from ./mock with a little
   artificial latency so loading and error states are real states.
   VITE_USE_MOCK=false talks to VITE_API_BASE using the endpoints in
   ./endpoints.ts. Every function returns the same canonical types.
   ================================================================== */

const USE_MOCK = (import.meta.env.VITE_USE_MOCK ?? 'true') !== 'false'
const BASE = (import.meta.env.VITE_API_BASE ?? '').replace(/\/$/, '')
const LATENCY = 320
const TIMEOUT = 12_000
let csrfToken: string | null = null

export function presenceSocketUrl(): string {
  const fallback = `${location.protocol}//${location.hostname}:8000/api`
  const url = new URL(BASE || fallback, location.href)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  url.pathname = `${url.pathname.replace(/\/$/, '').replace(/\/api$/, '')}/ws/presence`
  url.search = ''
  return url.toString()
}

export type ApiErrorKind = 'network' | 'timeout' | 'http' | 'parse'

export class ApiError extends Error {
  kind: ApiErrorKind
  status?: number
  detail?: unknown

  constructor(kind: ApiErrorKind, message: string, status?: number, detail?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
    this.detail = detail
  }
}

/* ------------------------------- transport ------------------------------- */

const inflight = new Map<string, Promise<unknown>>()

async function request<T>(
  path: string,
  init: RequestInit & { system?: SystemId; signal?: AbortSignal; writeContext?: WriteContext } = {},
  attempt = 0,
): Promise<T> {
  const { system, writeContext: suppliedWriteContext, ...rest } = init
  const method = (rest.method ?? 'GET').toUpperCase()
  const writing = method !== 'GET' && method !== 'HEAD'
  const inputHeaders = new Headers(rest.headers)
  const bodyKey = (() => {
    if (typeof rest.body !== 'string') return undefined
    try {
      const parsed = JSON.parse(rest.body) as { idempotency_key?: unknown }
      return typeof parsed.idempotency_key === 'string' ? parsed.idempotency_key : undefined
    } catch {
      return undefined
    }
  })()
  const writeContext = writing
    ? suppliedWriteContext ?? createWriteContext(rest.body, inputHeaders.get('Idempotency-Key') ?? bodyKey)
    : undefined
  if (writing && !csrfToken) {
    throw new ApiError('http', 'The security token is not ready. Reload the console and try again.', 403)
  }
  const requestBody = writeContext?.body ?? rest.body
  const url = `${BASE}${path}`
  const key = `${rest.method ?? 'GET'} ${url}`

  // dedupe concurrent GETs
  if ((rest.method ?? 'GET') === 'GET' && inflight.has(key)) return inflight.get(key) as Promise<T>

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT)
  if (rest.signal) rest.signal.addEventListener('abort', () => controller.abort(), { once: true })

  const run = (async () => {
    let res: Response
    try {
      res = await fetch(url, {
        ...rest,
        signal: controller.signal,
        body: requestBody,
        headers: {
          Accept: 'application/json',
          ...(requestBody ? { 'Content-Type': 'application/json' } : {}),
          ...(system ? { 'X-System': system } : {}),
          ...(rest.headers ?? {}),
          ...(writeContext
            ? {
                'X-CSRF-Token': csrfToken!,
                'X-Client-Timestamp': writeContext.clientTs,
                'Idempotency-Key': writeContext.idempotencyKey,
              }
            : {}),
        },
        credentials: 'include',
      })
    } catch (err) {
      clearTimeout(timer)
      const aborted = err instanceof DOMException && err.name === 'AbortError'
      const error = new ApiError(
        aborted ? 'timeout' : 'network',
        aborted ? 'The request timed out.' : 'The console could not reach the server.',
      )
      // retry network/timeout twice with backoff
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt)))
        return request<T>(path, { ...init, body: requestBody, ...(writeContext ? { writeContext } : {}) }, attempt + 1)
      }
      throw error
    }
    clearTimeout(timer)
    const rotatedToken = res.headers.get('X-CSRF-Token')
    if (rotatedToken) csrfToken = rotatedToken

    if (!res.ok) {
      const detail = await res.json().catch(() => undefined)
      if (res.status >= 500 && attempt < 2) {
        await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt)))
        return request<T>(path, { ...init, body: requestBody, ...(writeContext ? { writeContext } : {}) }, attempt + 1)
      }
      throw new ApiError('http', httpMessage(res.status, detail), res.status, detail)
    }

    if (res.status === 204) return undefined as T
    try {
      return (await res.json()) as T
    } catch {
      throw new ApiError('parse', 'The server returned a response the console could not read.')
    }
  })()

  if ((rest.method ?? 'GET') === 'GET') {
    inflight.set(key, run)
    run.finally(() => inflight.delete(key)).catch(() => {})
  }
  return run
}

function httpMessage(status: number, detail: unknown): string {
  const d = detail as { message?: string; detail?: string } | undefined
  if (d?.message) return d.message
  if (d?.detail) return d.detail
  if (status === 401) return 'Your session expired. Sign in again.'
  if (status === 403) return 'You do not have access to this call.'
  if (status === 404) return 'That record no longer exists.'
  if (status === 422) return 'The server rejected the request. Check the fields and try again.'
  if (status >= 500) return 'The triage service is not responding. Nothing was dispatched.'
  return `Request failed (${status}).`
}

/** Mock helper: resolve after a small delay so skeletons are visible. */
function wait<T>(value: T, ms = LATENCY): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms))
}

function choose<T>(mockFn: () => Promise<T>, httpFn: () => Promise<T>): Promise<T> {
  return USE_MOCK ? mockFn() : httpFn()
}

/* --------------------------------- api ---------------------------------- */

export interface DispatchPayload {
  call_id: string
  system: 'B3'
  /** `accept` is invalid on a hand-off: the console never sends it and the backend rejects it. */
  decision: DecisionKind
  suggested_level: Level | null
  final_level: Level
  override_reason?: string
  confirmed: true
  dispatcher_id: string
  /** One per decision; a retry reuses it so the backend can drop a duplicate. */
  idempotency_key: string
}

/** Mock only: the signed-in clinician's saved field reviews, kept in memory for the session. */
const mockFieldReviews = new Map<string, FieldReview>()

/** Mock decision log counter. The first dispatch of a session is DL-0042. */
let logCounter = 41

export const api = {
  indiaDraftDataAvailable: !USE_MOCK,

  isMock: USE_MOCK,
  base: BASE,

  /** The server's session, or a 401 ApiError when nobody is signed in. */
  getSession(): Promise<Session> {
    return choose(
      () =>
        wait(mockReadSession()).then((s) => {
          if (!s) throw new ApiError('http', 'Your session expired. Sign in again.', 401)
          return s
        }),
      () => request<Session>(EP.session),
    )
  },

  /** The server sets the cookie and answers with the session it created; the role may differ from the one asked for. */
  signIn(user: string, role: Role): Promise<Session> {
    return choose(
      () => wait(mockWriteSession(user, role)).then((session) => {
        registerMockPresence(user, role)
        return session
      }),
      () => request<Session>(EP.session, { method: 'POST', body: JSON.stringify({ user, role }) }),
    )
  },

  signOut(): Promise<void> {
    return choose(
      () => wait(undefined as void, 0).then(() => {
        markMockOffline()
        mockClearSession()
      }),
      () => request<void>(EP.session, { method: 'DELETE' }),
    )
  },

  getPresence(user: string, role: Role): Promise<PresenceRoster> {
    return choose(
      () => wait(mockPresenceSnapshot(user, role)),
      () => request<PresenceRoster>(EP.teamPresence),
    )
  },

  heartbeatPresence(active: boolean): Promise<{ status: PresenceStatus }> {
    return choose(
      () => wait(heartbeatMockPresence(active)),
      () => request<{ status: PresenceStatus }>(EP.presenceHeartbeat, {
        method: 'POST',
        body: JSON.stringify({ active }),
      }),
    )
  },

  setPresence(status: 'automatic' | 'away'): Promise<{ status: PresenceStatus }> {
    return choose(
      () => wait(setMockPresence(status)),
      () => request<{ status: PresenceStatus }>(EP.myPresence, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      }),
    )
  },

  /** Asks the telephony adapter to answer a ringing call. Only offered when the session says it can. */
  answerCall(id: string): Promise<void> {
    return choose(
      () => wait(undefined as void),
      () => request<void>(EP.answerCall(id), { method: 'POST' }),
    )
  },

  getCalls(query: { status?: string } = {}): Promise<Call[]> {
    return choose(
      () => wait(mock.calls.map(withState).filter((c) => !query.status || c.status === query.status)),
      () => request<Call[]>(EP.calls(query)),
    )
  },

  getCall(id: string): Promise<Call | undefined> {
    return choose(
      () => wait(mock.calls.filter((c) => c.id === id).map(withState)[0]),
      () => request<Call>(EP.call(id)),
    )
  },

  sendDispatch(payload: DispatchPayload): Promise<DispatchLogEntry> {
    // A hand-off can never be accepted. The console does not send this; the backend rejects it too.
    if (payload.decision === 'accept' && payload.suggested_level === null) {
      return Promise.reject(new ApiError('http', 'A handed-off call cannot be accepted. Choose a level.', 422))
    }
    return choose(
      () => {
        logCounter += 1
        const entry: DispatchLogEntry = {
          id: `DL-${String(logCounter).padStart(4, '0')}`,
          call_id: payload.call_id,
          at: new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
          decision: payload.decision,
          level: payload.final_level,
          suggested_level: payload.suggested_level,
          override_reason: payload.override_reason,
          system: payload.system,
        }
        noteDispatch(entry)
        return wait(entry, 420)
      },
      () =>
        request<DispatchLogEntry>(EP.decision(payload.call_id), {
          method: 'POST',
          system: payload.system,
          headers: { 'Idempotency-Key': payload.idempotency_key },
          body: JSON.stringify({ ...payload, client_ts: new Date().toISOString() }),
        }),
    )
  },

  endCall(callId: string): Promise<void> {
    return choose(
      () => wait(undefined, 200),
      () => request<void>(EP.endCall(callId), { method: 'POST' }),
    )
  },

  getRules(state: 'draft' | 'published' | 'all' = 'published'): Promise<Rule[]> {
    return choose(
      () =>
        wait(
          state === 'published'
            ? mock.rules
            : state === 'draft'
              ? mock.draftRules
              : [...mock.rules, ...mock.draftRules],
          120,
        ),
      () => request<Rule[]>(EP.rules(state)),
    )
  },

  getIndiaDraftRules(): Promise<IndiaProtocolRule[]> {
    return choose(
      () => wait([], 120),
      () => request<IndiaProtocolRule[]>(EP.rules('draft')),
    )
  },

  getIndiaDraftRule(ruleId: string): Promise<IndiaProtocolRule | undefined> {
    return choose(
      () => wait(undefined, 80),
      () => request<IndiaProtocolRule>(EP.rule(encodeURIComponent(ruleId))),
    )
  },

  getRule(ruleId: string): Promise<Rule | undefined> {
    return choose(
      () => wait(mock.ruleById(ruleId) ?? undefined, 80),
      () => request<Rule>(EP.rule(ruleId)),
    )
  },

  getCostMatrix(): Promise<{ matrix: CostMatrix; abstain_threshold: number }> {
    return choose(
      () => wait({ matrix: mock.costMatrix, abstain_threshold: mock.abstainThreshold }, 100),
      () => request<{ matrix: CostMatrix; abstain_threshold: number }>(EP.costs),
    )
  },

  saveCostMatrix(body: { matrix: CostMatrix; abstain_threshold: number }): Promise<void> {
    return choose(
      () => wait(undefined, 300),
      () => request<void>(EP.costs, { method: 'PUT', body: JSON.stringify(body) }),
    )
  },

  getEvaluation(query: { split?: string; noise?: string } = {}): Promise<EvaluationSummary> {
    return choose(
      () => wait<EvaluationSummary>({ systems: mock.systemMetrics, wer_by_noise: mock.werByNoise }),
      () => request<EvaluationSummary>(EP.evaluation(query)),
    )
  },

  /** Research only: per-call answers of every system next to the ground-truth level. */
  getCaseComparison(): Promise<CaseRow[]> {
    return choose(
      () => wait(caseRows, 120),
      () => request<CaseRow[]>(EP.caseComparison),
    )
  },

  getRiskCoverage(system: SystemId): Promise<RiskCoveragePoint[]> {
    return choose(
      () => wait<RiskCoveragePoint[]>([]),
      () => request<RiskCoveragePoint[]>(EP.riskCoverage(system)),
    )
  },

  /** Redacted field calls, a counts-only summary and the count threshold. `review` is the signed-in user's own. */
  getFieldReview(): Promise<FieldReviewData> {
    return choose(
      () => wait(fieldData(fieldCalls.map((c) => ({ ...c, review: mockFieldReviews.get(c.id) ?? null }))), 200),
      () => request<FieldReviewData>(EP.fieldCalls),
    )
  },

  /** Saves the signed-in user's review of one call. A retry sends the same payload and key. */
  saveFieldReview(payload: FieldReviewPayload): Promise<FieldReview> {
    const review: FieldReview = {
      clinician_id: payload.clinician_id,
      level: payload.level,
      mark: payload.mark,
      note: payload.note,
      ms: payload.ms,
    }
    return choose(
      () => {
        mockFieldReviews.set(payload.call_id, review)
        return wait(review, 300)
      },
      () =>
        request<FieldReview>(EP.fieldReview(payload.call_id), {
          method: 'PUT',
          headers: { 'Idempotency-Key': payload.idempotency_key },
          body: JSON.stringify({ ...payload, client_ts: new Date().toISOString() }),
        }),
    )
  },

  getReviewQueue(): Promise<ReviewCase[]> {
    return choose(
      () => wait(mock.reviewCases, 200),
      () => request<ReviewCase[]>(EP.reviewQueue),
    )
  },

  /** Live transcript stream. Falls back to polling if SSE is unavailable. */
  streamCall(
    callId: string,
    handlers: {
      onTranscript?: (line: TranscriptLine) => void
      onSuggestion?: (s: AiSuggestion) => void
      onError?: (err: ApiError) => void
    },
  ): () => void {
    if (USE_MOCK) return () => {}

    const url = `${BASE}${EP.callStream(callId)}`
    let source: EventSource | null = null
    let poller: number | undefined
    let closed = false

    const startPolling = () => {
      poller = window.setInterval(async () => {
        if (closed) return
        try {
          const call = await request<Call>(EP.call(callId))
          const last = call.transcript.at(-1)
          if (last) handlers.onTranscript?.(last)
          if (call.suggestion) handlers.onSuggestion?.(call.suggestion)
        } catch (err) {
          handlers.onError?.(err as ApiError)
        }
      }, 4000)
    }

    try {
      source = new EventSource(url, { withCredentials: true })
      source.addEventListener('transcript', (e) => {
        try {
          handlers.onTranscript?.(JSON.parse((e as MessageEvent).data))
        } catch {
          /* ignore malformed frame */
        }
      })
      source.addEventListener('suggestion', (e) => {
        try {
          handlers.onSuggestion?.(JSON.parse((e as MessageEvent).data))
        } catch {
          /* ignore malformed frame */
        }
      })
      source.onerror = () => {
        source?.close()
        if (!polling) {
          polling = true
          startPolling()
        }
      }
    } catch {
      startPolling()
    }
    let polling = false

    return () => {
      closed = true
      source?.close()
      if (poller) window.clearInterval(poller)
    }
  },
}

export { mock }
