import { describe, expect, it } from 'vitest'
import { canOpen, homeFor, ROLES, ROLE_LABEL } from './roles'

describe('roles', () => {
  it('lands each role on its own page', () => {
    expect(homeFor('dispatcher')).toBe('/console/dashboard')
    expect(homeFor('reviewer')).toBe('/review')
    expect(homeFor('researcher')).toBe('/console/evaluation')
    expect(homeFor('clinician')).toBe('/console/field')
  })

  it('lets a dispatcher open the dashboard and calls, and nothing else', () => {
    expect(canOpen('dispatcher', '/console/dashboard')).toBe(true)
    expect(canOpen('dispatcher', '/console/calls')).toBe(true)
    expect(canOpen('dispatcher', '/console/calls/CALL-0142')).toBe(true)
    for (const p of ['/console/evaluation', '/console/kb', '/console/costs', '/review', '/console/field']) {
      expect(canOpen('dispatcher', p)).toBe(false)
    }
  })

  it('lets a reviewer open the study and nothing else', () => {
    expect(canOpen('reviewer', '/review')).toBe(true)
    for (const p of ['/console/dashboard', '/console/calls', '/console/calls/CALL-0142', '/console/evaluation', '/console/kb', '/console/costs', '/console/field']) {
      expect(canOpen('reviewer', p)).toBe(false)
    }
  })

  it('lets a researcher open everything', () => {
    for (const p of ['/console/dashboard', '/console/calls', '/console/evaluation', '/console/kb', '/console/costs', '/review', '/console/field']) {
      expect(canOpen('researcher', p)).toBe(true)
    }
  })

  it('lets a clinician open the field review and nothing else', () => {
    expect(canOpen('clinician', '/console/field')).toBe(true)
    for (const p of ['/console/dashboard', '/console/calls', '/console/calls/CALL-0142', '/console/evaluation', '/console/kb', '/console/costs', '/review']) {
      expect(canOpen('clinician', p)).toBe(false)
    }
  })

  it('offers the clinician role at sign-in with a label', () => {
    expect(ROLES).toContain('clinician')
    expect(ROLE_LABEL.clinician).toBe('Clinician')
  })

  it('does not match on a shared prefix', () => {
    expect(canOpen('dispatcher', '/console/calls-archive')).toBe(false)
    expect(canOpen('reviewer', '/review-old')).toBe(false)
    expect(canOpen('clinician', '/console/field-archive')).toBe(false)
  })
})
