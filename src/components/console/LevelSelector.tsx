import { LEVELS, LEVEL_META } from '../../lib/levels'
import type { Level } from '../../lib/types'
import { cn } from '../../lib/cn'

/**
 * A to E as one radio group, most urgent first. The reviewer study locks the level the assistant
 * suggested (an override must differ); the field review does not, because a clinician may agree.
 */
export function LevelSelector({
  value,
  suggested,
  onPick,
  lockSuggested = true,
  label = 'Your level',
}: {
  value: Level | null
  suggested: Level | null
  onPick: (l: Level) => void
  lockSuggested?: boolean
  label?: string
}) {
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-5 gap-1.5">
      {[...LEVELS].reverse().map((l) => {
        const isSuggested = l === suggested
        return (
          <button
            key={l}
            type="button"
            role="radio"
            aria-checked={value === l}
            disabled={isSuggested && lockSuggested}
            onClick={() => onPick(l)}
            className={cn(
              'flex flex-col items-center rounded-[10px] border px-1 py-1.5 transition-colors duration-[var(--dur-fast)]',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:cursor-not-allowed disabled:opacity-60',
              value === l ? 'border-accent bg-[var(--accent-tint)]' : 'border-border bg-surface hover:border-border-strong hover:bg-surface-2',
            )}
          >
            <span
              data-num
              className={cn(
                'font-mono text-[15px] leading-5 font-semibold',
                LEVEL_META[l].tone === 'danger' ? 'text-danger' : LEVEL_META[l].tone === 'warn' ? 'text-warn' : 'text-text',
              )}
            >
              {l}
            </span>
            <span className="text-[11px] leading-4 text-soft">{LEVEL_META[l].word}</span>
            {isSuggested ? <span className="text-[10px] leading-3 font-semibold text-accent">Suggested</span> : <span className="h-3" aria-hidden />}
          </button>
        )
      })}
    </div>
  )
}
