import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DispatchPayload } from './api'
import { costMatrix } from './mock'

const session = {
  user: 'DSP-014',
  role: 'dispatcher' as const,
  deployment_mode: 'test' as const,
  region: 'IN',
  languages: ['en-IN'],
  kb: { version: 'KB v1.0', rules_total: 10, rules_reviewed: 4 },
  cad_enabled: false,
}

const json = (body: unknown, status = 200, csrf = 'csrf-rotated') =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf } })
const empty = (csrf = 'csrf-rotated') => new Response(null, { status: 204, headers: { 'X-CSRF-Token': csrf } })

describe('API writes', () => {
  let requests: { url: string; init: RequestInit }[]
  let retryDecision = false
  let api: typeof import('./api').api

  beforeEach(async () => {
    vi.resetModules()
    vi.stubEnv('VITE_USE_MOCK', 'false')
    vi.stubEnv('VITE_API_BASE', 'https://backend.example/api')
    requests = []
    retryDecision = false
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
      const url = String(input)
      requests.push({ url, init })
      const method = init.method ?? 'GET'
      if (url.endsWith('/session') && method === 'GET') return json({ message: 'Sign in' }, 401, 'csrf-bootstrap')
      if (url.endsWith('/session') && method === 'POST') return json(session)
      if (url.endsWith('/session') && method === 'DELETE') return empty()
      if (url.endsWith('/answer') || url.endsWith('/end') || url.endsWith('/costs')) return empty()
      if (url.endsWith('/decisions') && retryDecision) {
        retryDecision = false
        return json({ message: 'Try again' }, 500)
      }
      if (url.endsWith('/decisions')) return json({ id: 'DL-0001', call_id: 'C-1', decision: 'override', level: 'C', system: 'B3' })
      if (url.endsWith('/review')) return json({ clinician_id: 'CLN-007', level: 'C', mark: 'appropriate', note: '', ms: 12 })
      return json({})
    })
    vi.stubGlobal('fetch', fetchMock)
    ;({ api } = await import('./api'))
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it('puts CSRF, client timestamp, and idempotency metadata on every write', async () => {
    await expect(api.getSession()).rejects.toMatchObject({ status: 401 })
    await api.signIn('DSP-014', 'dispatcher')
    await api.signOut()
    await api.answerCall('C-1')
    const payload: DispatchPayload = {
      call_id: 'C-1', system: 'B3', decision: 'override', suggested_level: 'D', final_level: 'C',
      override_reason: 'Caller symptoms changed', confirmed: true, dispatcher_id: 'DSP-014', idempotency_key: 'decision-key',
    }
    await api.sendDispatch(payload)
    await api.endCall('C-1')
    await api.saveCostMatrix({ matrix: costMatrix, abstain_threshold: 1.5 })
    await api.saveFieldReview({
      call_id: 'FLD-0301', clinician_id: 'CLN-007', level: 'C', mark: 'appropriate', note: '', ms: 12, idempotency_key: 'review-key',
    })
    await api.heartbeatPresence(true)
    await api.setPresence('away')

    const writes = requests.filter(({ init }) => init.method && init.method !== 'GET')
    expect(writes).toHaveLength(9)
    for (const { init } of writes) {
      const headers = new Headers(init.headers)
      expect(headers.get('X-CSRF-Token')).toBeTruthy()
      expect(headers.get('X-Client-Timestamp')).toMatch(/^\d{4}-\d\d-\d\dT/)
      expect(headers.get('Idempotency-Key')).toBeTruthy()
      if (typeof init.body === 'string' && init.body.startsWith('{')) {
        const body = JSON.parse(init.body) as Record<string, unknown>
        expect(body.client_ts).toBeTruthy()
        expect(body.idempotency_key).toBe(headers.get('Idempotency-Key'))
      }
    }
    expect(new Headers(writes[0]!.init.headers).get('X-CSRF-Token')).toBe('csrf-bootstrap')
    expect(new Headers(writes[1]!.init.headers).get('X-CSRF-Token')).toBe('csrf-rotated')
    expect(new Headers(writes[3]!.init.headers).get('Idempotency-Key')).toBe('decision-key')
    expect(new Headers(writes[6]!.init.headers).get('Idempotency-Key')).toBe('review-key')
  })

  it('reuses the same key and timestamp when a write is retried', async () => {
    await expect(api.getSession()).rejects.toMatchObject({ status: 401 })
    retryDecision = true
    const payload: DispatchPayload = {
      call_id: 'C-1', system: 'B3', decision: 'override', suggested_level: 'D', final_level: 'C',
      override_reason: 'Caller symptoms changed', confirmed: true, dispatcher_id: 'DSP-014', idempotency_key: 'retry-key',
    }
    await api.sendDispatch(payload)
    const attempts = requests.filter(({ url }) => url.endsWith('/decisions'))
    expect(attempts).toHaveLength(2)
    expect(new Headers(attempts[0]!.init.headers).get('Idempotency-Key')).toBe('retry-key')
    expect(new Headers(attempts[1]!.init.headers).get('Idempotency-Key')).toBe('retry-key')
    expect(new Headers(attempts[1]!.init.headers).get('X-Client-Timestamp')).toBe(new Headers(attempts[0]!.init.headers).get('X-Client-Timestamp'))
    expect(attempts[1]!.init.body).toBe(attempts[0]!.init.body)
  })
})
