import { cn } from '../../lib/cn'
import { footerText } from '../../lib/mode'
import type { DeploymentMode } from '../../lib/types'

export function Mark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      className={cn('size-5', className)}
      fill="none"
    >
      <rect x="0.75" y="0.75" width="22.5" height="22.5" rx="6" stroke="currentColor" strokeWidth="1.5" opacity="0.28" />
      <path d="M12 5.75v8" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <circle cx="12" cy="17.25" r="1.4" fill="currentColor" />
    </svg>
  )
}

export function Logo({ className, tone = 'default' }: { className?: string; tone?: 'default' | 'inverse' }) {
  return (
    <span className={cn('inline-flex items-center gap-2', className)}>
      <Mark className={tone === 'inverse' ? 'text-white' : 'text-text'} />
      <span
        className={cn(
          'text-[14px] font-semibold tracking-[-0.01em]',
          tone === 'inverse' ? 'text-white' : 'text-text',
        )}
      >
        Triage Assistant
      </span>
    </span>
  )
}

/** The footer notice, shown once per screen. The wording follows the deployment mode; before sign-in there is no mode. */
export function SimNotice({ mode, className }: { mode?: DeploymentMode; className?: string }) {
  return <p className={cn('text-[11px] leading-4 text-faint', className)}>{footerText(mode)}</p>
}
