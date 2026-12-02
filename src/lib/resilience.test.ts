import { describe, expect, it, vi } from 'vitest'
import { liveUrl } from './live'
import { createWriteContext, isNewSequence, reconnectDelay } from './resilience'

describe('reconnectDelay', () => {
  it('backs off exponentially, caps at 30 seconds, and applies bounded jitter', () => {
    expect(reconnectDelay(0, () => 0)).toBe(400)
    expect(reconnectDelay(1, () => 0.5)).toBe(1000)
    expect(reconnectDelay(20, () => 1)).toBe(30_000)
  })
})

describe('isNewSequence', () => {
  it('accepts only increasing safe integer cursors', () => {
    expect(isNewSequence(2, 1)).toBe(true)
    expect(isNewSequence(1, 1)).toBe(false)
    expect(isNewSequence('2', 1)).toBe(false)
    expect(isNewSequence(Number.MAX_SAFE_INTEGER + 1, 0)).toBe(false)
  })
})

describe('liveUrl resume cursor', () => {
  it('adds the last sequence only to reconnect URLs', () => {
    vi.stubGlobal('location', { protocol: 'https:', hostname: 'console.example' })
    expect(liveUrl('main', 'viewer')).toBe('wss://console.example:8000/ws/live?session=main&role=viewer')
    expect(liveUrl('main', 'viewer', 42)).toBe('wss://console.example:8000/ws/live?session=main&role=viewer&after=42')
    vi.unstubAllGlobals()
  })
})

describe('createWriteContext', () => {
  it('adds a timestamp and stable key to a JSON body', () => {
    const context = createWriteContext('{"value":1}', undefined, '2026-11-10T09:00:00Z', () => 'key-1')
    expect(JSON.parse(context.body as string)).toEqual({ value: 1, client_ts: '2026-11-10T09:00:00Z', idempotency_key: 'key-1' })
    expect(context).toMatchObject({ clientTs: '2026-11-10T09:00:00Z', idempotencyKey: 'key-1' })
  })

  it('refreshes timestamps for a new write while retaining a supplied key', () => {
    const first = createWriteContext('{"client_ts":"then","idempotency_key":"same"}', undefined, 'now')
    const second = createWriteContext('binary', 'same', 'now')
    expect(JSON.parse(first.body as string)).toEqual({ client_ts: 'now', idempotency_key: 'same' })
    expect(second.body).toBe('binary')
  })
})
