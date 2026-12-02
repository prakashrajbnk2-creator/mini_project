import { ROLES, type Role } from './roles'
import { isDeploymentMode } from './mode'
import { rules } from './fixtures/rules'
import type { DeploymentMode, Session } from './types'

/* MOCK ONLY. Stands in for the server's session cookie when VITE_USE_MOCK is on, so a reload
   keeps you signed in the way a real cookie would. It carries a user and a role and nothing else.
   api.ts calls it only from its mock branches, and vite.config.ts refuses a production build
   that still has the mock on. With a real backend the role and mode come from GET /session. */

const COOKIE = 'ta-mock-session'

function mockMode(): DeploymentMode {
  const v = import.meta.env.VITE_MOCK_MODE
  return isDeploymentMode(v) ? v : 'test'
}

function readCookie(): { user: string; role: Role } | null {
  const hit = document.cookie.split('; ').find((c) => c.startsWith(`${COOKIE}=`))
  if (!hit) return null
  try {
    const v = JSON.parse(decodeURIComponent(hit.slice(COOKIE.length + 1))) as { user?: unknown; role?: unknown }
    return typeof v.user === 'string' && v.user && ROLES.includes(v.role as Role) ? { user: v.user, role: v.role as Role } : null
  } catch {
    return null
  }
}

export function mockSessionFor(user: string, role: Role): Session {
  return {
    user,
    role,
    deployment_mode: mockMode(),
    region: 'IN',
    languages: ['en-IN'],
    kb: {
      version: 'KB v1.0',
      rules_total: rules.length,
      rules_reviewed: rules.filter((r) => r.reviewed_by !== null).length,
    },
    cad_enabled: false,
    can_answer: import.meta.env.VITE_MOCK_CAN_ANSWER === 'true',
    adapter_kind: import.meta.env.VITE_MOCK_ADAPTER || undefined,
    asr_confidence_threshold: 0.6,
  }
}

export function mockReadSession(): Session | null {
  const c = readCookie()
  return c ? mockSessionFor(c.user, c.role) : null
}

export function mockWriteSession(user: string, role: Role): Session {
  document.cookie = `${COOKIE}=${encodeURIComponent(JSON.stringify({ user, role }))}; path=/; SameSite=Strict`
  return mockSessionFor(user, role)
}

export function mockClearSession(): void {
  document.cookie = `${COOKIE}=; path=/; max-age=0; SameSite=Strict`
}
