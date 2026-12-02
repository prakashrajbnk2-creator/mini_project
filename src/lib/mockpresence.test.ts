import { beforeEach, describe, expect, it, vi } from 'vitest'

describe('mock presence state', () => {
  beforeEach(() => vi.resetModules())

  it('tracks online, away, automatic activity, and offline states in memory', async () => {
    const presence = await import('./mockpresence')
    presence.registerMockPresence('DSP-014', 'dispatcher')
    expect(presence.mockPresenceSnapshot('DSP-014', 'dispatcher').current_status).toBe('online')
    expect(presence.setMockPresence('away').status).toBe('away')
    expect(presence.heartbeatMockPresence(true).status).toBe('away')
    expect(presence.setMockPresence('automatic').status).toBe('online')
    expect(presence.heartbeatMockPresence(false).status).toBe('away')
    presence.markMockOffline()
    expect(presence.readMockPresence().members[0]?.status).toBe('offline')
  })
})
