/** Who is signed in decides the home screen and which routes open. Browser-only; nothing is verified. */
export type Role = 'dispatcher' | 'reviewer' | 'researcher' | 'clinician'

export const ROLES: Role[] = ['dispatcher', 'reviewer', 'researcher', 'clinician']

export const ROLE_LABEL: Record<Role, string> = {
  dispatcher: 'Dispatcher',
  reviewer: 'Reviewer',
  researcher: 'Researcher',
  clinician: 'Clinician',
}

/** The field review screen: researchers and clinicians. */
export const FIELD_PATH = '/console/field'

export function homeFor(role: Role): string {
  if (role === 'reviewer') return '/review'
  if (role === 'researcher') return '/console/evaluation'
  if (role === 'clinician') return FIELD_PATH
  return '/console/dashboard'
}

/** Whether `role` may open `pathname`. Researchers see everything; the others see one area (dispatchers two). */
export function canOpen(role: Role, pathname: string): boolean {
  if (role === 'researcher') return true
  const areas =
    role === 'reviewer' ? ['/review'] : role === 'clinician' ? [FIELD_PATH] : ['/console/dashboard', '/console/calls']
  return areas.some((a) => pathname === a || pathname.startsWith(`${a}/`))
}
