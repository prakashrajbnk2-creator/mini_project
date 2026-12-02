import { describe, expect, it } from 'vitest'
import { bridgeAvailable, footerText, isDeploymentMode, modeChipVisible, showValidationBanner } from './mode'
import type { DeploymentMode } from './types'

const kb = (reviewed: number, total = 10) => ({ version: 'KB v1.0', rules_total: total, rules_reviewed: reviewed })

describe('validation banner', () => {
  it('shows in assist and live while any rule is unsigned', () => {
    expect(showValidationBanner({ deployment_mode: 'assist', kb: kb(9) })).toBe(true)
    expect(showValidationBanner({ deployment_mode: 'live', kb: kb(0) })).toBe(true)
  })
  it('never shows in test or shadow', () => {
    expect(showValidationBanner({ deployment_mode: 'test', kb: kb(0) })).toBe(false)
    expect(showValidationBanner({ deployment_mode: 'shadow', kb: kb(0) })).toBe(false)
  })
  it('goes away only when every rule is signed', () => {
    expect(showValidationBanner({ deployment_mode: 'live', kb: kb(10) })).toBe(false)
  })
})

describe('mode chip', () => {
  it('hides shadow from dispatchers and reviewers', () => {
    expect(modeChipVisible('shadow', 'dispatcher')).toBe(false)
    expect(modeChipVisible('shadow', 'reviewer')).toBe(false)
    expect(modeChipVisible('shadow', 'researcher')).toBe(true)
    expect(modeChipVisible('shadow', 'clinician')).toBe(true)
  })
  it('shows every other mode to everyone', () => {
    for (const m of ['test', 'assist', 'live'] as DeploymentMode[]) {
      expect(modeChipVisible(m, 'dispatcher')).toBe(true)
    }
  })
})

describe('footer', () => {
  it('says simulated only in test mode', () => {
    expect(footerText('test')).toMatch(/Simulated or test calls only/)
    for (const m of ['shadow', 'assist', 'live'] as DeploymentMode[]) expect(footerText(m)).not.toMatch(/simulated/i)
    expect(footerText(undefined)).not.toMatch(/simulated/i)
  })
  it('uses the decision-support line in assist and live', () => {
    expect(footerText('assist')).toBe('Decision support. The dispatcher decides every dispatch.')
    expect(footerText('live')).toBe(footerText('assist'))
  })
})

describe('bridge and mode values', () => {
  it('opens the bridge only in test mode', () => {
    expect(bridgeAvailable('test')).toBe(true)
    expect(bridgeAvailable('shadow')).toBe(false)
    expect(bridgeAvailable('assist')).toBe(false)
    expect(bridgeAvailable('live')).toBe(false)
    expect(bridgeAvailable(undefined)).toBe(false)
  })
  it('accepts only the four modes', () => {
    expect(isDeploymentMode('live')).toBe(true)
    expect(isDeploymentMode('prod')).toBe(false)
    expect(isDeploymentMode(undefined)).toBe(false)
  })
})
