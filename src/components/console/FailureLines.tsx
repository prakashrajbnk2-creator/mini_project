import { AlertTriangle } from 'lucide-react'
import { failuresFor, useHealth } from '../../lib/audiohealth'
import { cn } from '../../lib/cn'
import { Button } from '../ui/Button'

/**
 * One line per active failure, at most one action each. Information only: this component takes
 * no part in End call, the level selector or Dispatch, and none of them reads from it.
 */
export function FailureLines({
  settingsVisible,
  onOpenSettings,
  className,
}: {
  settingsVisible: boolean
  onOpenSettings: () => void
  className?: string
}) {
  const health = useHealth()
  const items = failuresFor(health, settingsVisible)
  if (items.length === 0) return null
  return (
    <ul role="status" aria-label="Call health" className={cn('flex flex-col gap-1.5', className)}>
      {items.map((f) => (
        <li
          key={f.id}
          data-testid={`failure-${f.id}`}
          className="flex items-center gap-2 rounded-[8px] border border-[var(--warn-line)] bg-[var(--warn-tint)] px-3 py-1.5 text-[12px] leading-4 font-medium text-warn"
        >
          <AlertTriangle aria-hidden className="size-3.5 shrink-0" strokeWidth={1.5} />
          <span className="min-w-0 flex-1">{f.text}</span>
          {f.action ? (
            <Button size="sm" variant="ghost" onClick={onOpenSettings}>
              {f.actionLabel}
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  )
}
