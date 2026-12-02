import type { PresenceMember, PresenceRoster, PresenceStatus } from './types'
import type { Role } from './roles'

const members = new Map<string, PresenceMember>()
let currentId: string | null = null
let manualAway = false

function key(user: string) {
  return user.trim().toLocaleLowerCase()
}

export function registerMockPresence(user: string, role: Role) {
  currentId = key(user)
  const prior = members.get(currentId)
  members.set(currentId, {
    staff_id: currentId,
    display_name: user,
    role,
    status: manualAway ? 'away' : 'online',
    revision: (prior?.revision ?? 0) + 1,
  })
}

export function markMockOffline() {
  if (!currentId) return
  const prior = members.get(currentId)
  if (prior) members.set(currentId, { ...prior, status: 'offline', revision: prior.revision + 1 })
  currentId = null
  manualAway = false
}

export function mockPresenceSnapshot(user: string, role: Role): PresenceRoster {
  registerMockPresence(user, role)
  return readMockPresence()
}

export function readMockPresence(): PresenceRoster {
  return {
    members: [...members.values()].sort((a, b) => a.display_name.localeCompare(b.display_name)),
    current_status: currentId ? members.get(currentId)?.status ?? 'offline' : 'offline',
  }
}

export function setMockPresence(status: 'automatic' | 'away'): { status: PresenceStatus } {
  manualAway = status === 'away'
  if (currentId) {
    const prior = members.get(currentId)
    if (prior) {
      members.set(currentId, {
        ...prior,
        status: manualAway ? 'away' : 'online',
        revision: prior.revision + 1,
      })
    }
  }
  return { status: manualAway ? 'away' : 'online' }
}

export function heartbeatMockPresence(active: boolean): { status: PresenceStatus } {
  const status: PresenceStatus = manualAway ? 'away' : active ? 'online' : 'away'
  if (currentId) {
    const prior = members.get(currentId)
    if (prior) members.set(currentId, { ...prior, status, revision: prior.revision + 1 })
  }
  return { status }
}
