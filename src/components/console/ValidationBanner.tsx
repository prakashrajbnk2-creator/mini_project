import { ShieldAlert } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { cn } from '../../lib/cn'
import { showValidationBanner, VALIDATION_BANNER_TEXT } from '../../lib/mode'

/** One line, no close button. Shown while the assistant is in front of a dispatcher on unsigned rules. */
export function ValidationBanner({ className }: { className?: string }) {
  const { session } = useAuth()
  if (!session || !showValidationBanner(session)) return null
  return (
    <p
      role="status"
      className={cn(
        'flex items-center gap-2 rounded-[8px] border border-[var(--warn-line)] bg-[var(--warn-tint)] px-3 py-1.5 text-[12px] leading-4 font-medium text-warn',
        className,
      )}
    >
      <ShieldAlert aria-hidden className="size-3.5 shrink-0" strokeWidth={1.5} />
      {VALIDATION_BANNER_TEXT}
    </p>
  )
}
