/** Retry delay with capped exponential growth and bounded jitter. */
export function reconnectDelay(attempt: number, random = Math.random): number {
  const base = Math.min(30_000, 500 * 2 ** Math.max(0, attempt))
  const jitter = 0.8 + Math.max(0, Math.min(1, random())) * 0.4
  return Math.min(30_000, Math.round(base * jitter))
}

/** Sequence numbers are monotonic within a live session. Missing/malformed values are rejected. */
export function isNewSequence(seq: unknown, last: number): seq is number {
  return typeof seq === 'number' && Number.isSafeInteger(seq) && seq > last
}

/** Build a retry-safe idempotent write context once, before the first network attempt. */
export interface WriteContext {
  clientTs: string
  idempotencyKey: string
  body?: BodyInit | null
}

export function createWriteContext(
  body: BodyInit | null | undefined,
  existingKey?: string,
  now = new Date().toISOString(),
  makeKey: () => string = () => globalThis.crypto?.randomUUID?.() ?? `k-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`,
): WriteContext {
  const idempotencyKey = existingKey || makeKey()
  if (typeof body !== 'string') return { clientTs: now, idempotencyKey, body }

  try {
    const parsed = JSON.parse(body) as unknown
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const value = parsed as Record<string, unknown>
      return {
        clientTs: now,
        idempotencyKey,
        body: JSON.stringify({ ...value, client_ts: now, idempotency_key: value.idempotency_key ?? idempotencyKey }),
      }
    }
  } catch {
    // Non-JSON bodies still receive the timestamp and key in headers.
  }
  return { clientTs: now, idempotencyKey, body }
}
