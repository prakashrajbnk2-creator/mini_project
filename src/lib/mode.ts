import type { Role } from './roles'
import type { DeploymentMode, Session } from './types'

/* Pure rules for what the deployment mode changes on screen. Kept apart from the
   components so they can be tested without a browser. */

export const DEPLOYMENT_MODES: DeploymentMode[] = ['test', 'shadow', 'assist', 'live']

export function isDeploymentMode(v: unknown): v is DeploymentMode {
  return typeof v === 'string' && (DEPLOYMENT_MODES as string[]).includes(v)
}

export const MODE_LABEL: Record<DeploymentMode, string> = {
  test: 'Test',
  shadow: 'Shadow',
  assist: 'Assist',
  live: 'Live',
}

/** Modes in which a dispatcher is working a real call and sees the assistant's output. */
export function isOperational(mode: DeploymentMode): boolean {
  return mode === 'assist' || mode === 'live'
}

/**
 * The top-bar chip. Shadow shows only to researchers and clinicians: a dispatcher in shadow mode
 * works as today and sees no sign of the assistant.
 */
export function modeChipVisible(mode: DeploymentMode, role: Role): boolean {
  if (mode !== 'shadow') return true
  return role === 'researcher' || role === 'clinician'
}

/** The non-dismissable banner: only while the assistant is in front of a dispatcher on rules nobody has signed. */
export function showValidationBanner(s: Pick<Session, 'deployment_mode' | 'kb'>): boolean {
  return isOperational(s.deployment_mode) && s.kb.rules_reviewed < s.kb.rules_total
}

export const VALIDATION_BANNER_TEXT = 'Suggestions use rules that have not been clinically validated.'

/** Footer line. Nothing says "simulated" outside test mode, and `undefined` (before sign-in) says only what is always true. */
export function footerText(mode: DeploymentMode | undefined): string {
  switch (mode) {
    case 'test':
      return 'Simulated or test calls only. Research prototype, not a medical device.'
    case 'assist':
    case 'live':
      return 'Decision support. The dispatcher decides every dispatch.'
    case 'shadow':
      return 'Real calls are processed for review only. Research prototype, not a medical device.'
    default:
      return 'Research prototype, not a medical device.'
  }
}

/** The phone bridge and the audio-source controls belong to test mode only. */
export function bridgeAvailable(mode: DeploymentMode | undefined): boolean {
  return mode === 'test'
}
