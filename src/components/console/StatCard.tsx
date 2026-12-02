import * as React from 'react'
import { useCountUp } from '../ui/Primitives'
import { Sparkline } from './Charts'
import { cn } from '../../lib/cn'

export function StatCard({
  label,
  value,
  context,
  spark,
  icon,
  countUp,
}: {
  label: string
  value: number
  context: string
  spark?: number[]
  icon: React.ReactNode
  countUp: boolean
}) {
  const shown = useCountUp(value, countUp)
  return (
    <div className={cn('relative rounded-[10px] border border-border bg-surface p-5 shadow-[var(--shadow-card)] transition-[border-color,box-shadow] duration-[var(--dur-fast)] hover:border-border-strong')}>
      <div className="flex items-start justify-between gap-3">
        <p className="label">{label}</p>
        <span aria-hidden className="grid size-7 place-items-center rounded-[6px] border border-border bg-surface-2 text-soft [&>svg]:size-4">
          {icon}
        </span>
      </div>
      <div className="mt-2 flex items-end justify-between gap-3">
        <p data-num className="font-mono text-[28px] leading-8 font-semibold tracking-[-0.02em] text-text">
          {shown}
        </p>
        {spark ? <Sparkline values={spark} /> : null}
      </div>
      <p className="mt-1.5 text-[12px] leading-4 text-soft">{context}</p>
    </div>
  )
}

export function StatCardSkeleton() {
  return (
    <div className="rounded-[10px] border border-border bg-surface p-5">
      <div className="skeleton h-3 w-24" />
      <div className="mt-3 flex items-end justify-between">
        <div className="skeleton h-7 w-12" />
        <div className="skeleton h-4 w-16" />
      </div>
      <div className="mt-2 skeleton h-3 w-32" />
    </div>
  )
}
