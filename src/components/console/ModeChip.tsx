import { Eye, FlaskConical, Phone, Radio } from 'lucide-react'
import { cn } from '../../lib/cn'
import { MODE_LABEL } from '../../lib/mode'
import type { DeploymentMode } from '../../lib/types'

const ICON = { test: FlaskConical, shadow: Eye, assist: Phone, live: Radio } as const

/** Text and icon, never colour alone. Neutral chrome in every mode: status colour is kept for status. */
export function ModeChip({ mode, className }: { mode: DeploymentMode; className?: string }) {
  const Icon = ICON[mode]
  return (
    <span
      className={cn(
        'inline-flex h-6 shrink-0 items-center gap-1 rounded-full border border-border bg-surface px-2 text-[11px] font-medium text-soft',
        className,
      )}
    >
      <Icon aria-hidden className="size-3" strokeWidth={1.5} />
      <span className="sr-only">Mode: </span>
      {MODE_LABEL[mode]}
    </span>
  )
}
