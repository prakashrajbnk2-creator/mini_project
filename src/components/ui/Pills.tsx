import { AlertTriangle, ArrowDownRight, ArrowUpRight, CheckCircle2, ChevronUp, Circle } from 'lucide-react'
import { REASON_LABELS, type CallStatus, type Level, type ReasonCode } from '../../lib/types'
import { LEVEL_META, type LevelIcon, type LevelTone } from '../../lib/levels'
import { cn } from '../../lib/cn'

/* ---------- Status pill: colour is never the only signal ---------- */

export function StatusPill({ status, className }: { status: CallStatus; className?: string }) {
  if (status === 'live') {
    return (
      <span
        className={cn(
          'inline-flex h-[22px] items-center gap-1.5 rounded-[999px] border px-2 text-[11px] font-semibold uppercase tracking-[0.06em]',
          'border-[var(--danger-line)] bg-[var(--danger-tint)] text-danger',
          className,
        )}
      >
        <span className="breathing-dot size-1.5 rounded-full bg-danger" aria-hidden />
        Live
      </span>
    )
  }
  if (status === 'handoff') {
    return (
      <span
        className={cn(
          'inline-flex h-[22px] items-center gap-1.5 rounded-[999px] border px-2 text-[11px] font-semibold uppercase tracking-[0.06em]',
          'border-[var(--warn-line)] bg-[var(--warn-tint)] text-warn',
          className,
        )}
      >
        <AlertTriangle aria-hidden className="size-3" strokeWidth={1.5} />
        Hand-off
      </span>
    )
  }
  return (
    <span
      className={cn(
        'inline-flex h-[22px] items-center gap-1.5 rounded-[999px] border px-2 text-[11px] font-semibold uppercase tracking-[0.06em]',
        'border-border bg-surface-2 text-soft',
        className,
      )}
    >
      <Circle aria-hidden className="size-2 fill-current" strokeWidth={0} />
      Closed
    </span>
  )
}

/* ---------- Level pill: A–E (levels.ts is the source of truth) ---------- */

const LEVEL_ICONS: Record<LevelIcon, React.ReactNode> = {
  'arrow-up-right': <ArrowUpRight aria-hidden className="size-3" strokeWidth={2} />,
  'chevron-up': <ChevronUp aria-hidden className="size-3" strokeWidth={2} />,
  'chevron-down': <ChevronUp aria-hidden className="size-3 rotate-180" strokeWidth={2} />,
  dot: <Circle aria-hidden className="size-2 fill-current" strokeWidth={0} />,
  'arrow-down-right': <ArrowDownRight aria-hidden className="size-3" strokeWidth={2} />,
}

const LEVEL_TONE: Record<LevelTone, string> = {
  danger: 'border-[var(--danger-line)] bg-[var(--danger-tint)] text-danger',
  warn: 'border-[var(--warn-line)] bg-[var(--warn-tint)] text-warn',
  neutral: 'border-border bg-surface-2 text-soft',
}

export function LevelPill({
  level,
  className,
  showWord = true,
  size = 'md',
}: {
  level: Level | null
  className?: string
  showWord?: boolean
  size?: 'md' | 'lg'
}) {
  if (!level) {
    return <span className={cn('text-[12px] text-faint', className)}>Not set</span>
  }
  const meta = LEVEL_META[level]
  const tone = LEVEL_TONE[meta.tone]
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center whitespace-nowrap rounded-[999px] border font-semibold tracking-[0.01em]',
        size === 'lg' ? 'h-10 gap-2.5 px-4 text-[18px] [&_svg]:size-5' : 'h-[22px] gap-1.5 px-2 text-[11px]',
        tone,
        className,
      )}
      title={`Level ${level} · ${meta.hint}`}
    >
      {LEVEL_ICONS[meta.icon]}
      <span data-num className="font-mono">{level}</span>
      {showWord ? <span className="whitespace-nowrap font-medium">{meta.word}</span> : null}
    </span>
  )
}

/** Compact A–E pill used in dense tables. */
export function LevelTag({ level, className }: { level: Level | null; className?: string }) {
  if (!level) return <span className={cn('text-[11px] text-faint', className)}>—</span>
  const meta = LEVEL_META[level]
  const tone = LEVEL_TONE[meta.tone]
  return (
    <span
      className={cn('inline-flex h-5 min-w-[22px] items-center justify-center rounded-[5px] border px-1 font-mono text-[11px] font-semibold', tone, className)}
      title={`Level ${level} · ${meta.hint}`}
    >
      {level}
    </span>
  )
}

export function levelWord(level: Level) {
  return LEVEL_META[level].word
}

export function ReasonPill({ reason, className }: { reason: ReasonCode; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-[22px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[999px] border border-border bg-surface px-2 text-[11px] font-medium text-soft',
        className,
      )}
      title={reason}
    >
      <AlertTriangle aria-hidden className="size-3 text-warn" strokeWidth={1.5} />
      {REASON_LABELS[reason] ?? reason}
    </span>
  )
}

export function VerifiedMark({ ok }: { ok: boolean }) {
  return ok ? (
    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-ok">
      <CheckCircle2 aria-hidden className="size-3" strokeWidth={1.5} />
      Citation verified
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-warn">
      <AlertTriangle aria-hidden className="size-3" strokeWidth={1.5} />
      Citation check failed
    </span>
  )
}
