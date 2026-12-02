import * as React from 'react'
import { motion, useReducedMotion } from 'motion/react'
export interface HourBucket {
  hour: number
  calls: number
}
import { cn } from '../../lib/cn'

/* ---------- Inline sparkline (accent only) ---------- */

export function Sparkline({ values, className }: { values: number[]; className?: string }) {
  const w = 64
  const h = 20
  const max = Math.max(...values, 1)
  const min = Math.min(...values)
  const span = Math.max(max - min, 1)
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * (w - 2) + 1
    const y = h - 2 - ((v - min) / span) * (h - 4)
    return [x, y] as const
  })
  const d = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ')

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={cn('h-5 w-16', className)} aria-hidden fill="none">
      <path d={d} stroke="var(--accent)" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" />
      {pts.length > 0 ? (
        <circle cx={pts[pts.length - 1]![0]} cy={pts[pts.length - 1]![1]} r="1.6" fill="var(--accent)" />
      ) : null}
    </svg>
  )
}

/* ---------- Shift activity: one restrained area chart ---------- */

export function ShiftActivity({ data }: { data: HourBucket[] }) {
  const [hover, setHover] = React.useState<number | null>(null)
  const reduce = useReducedMotion()
  const wrapRef = React.useRef<HTMLDivElement>(null)

  const w = 560
  const h = 168
  const padL = 24
  const padR = 8
  const padT = 12
  const padB = 22
  const max = Math.max(...data.map((d) => d.calls), 4)

  const x = (i: number) => padL + (i / Math.max(data.length - 1, 1)) * (w - padL - padR)
  const y = (v: number) => padT + (1 - v / max) * (h - padT - padB)

  const line = data.map((d, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(d.calls).toFixed(1)}`).join(' ')
  const area = `${line} L${x(data.length - 1).toFixed(1)},${y(0).toFixed(1)} L${x(0).toFixed(1)},${y(0).toFixed(1)} Z`

  const ticks = [0, Math.round(max / 2), max]

  return (
    <div ref={wrapRef} className="relative">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="h-[168px] w-full"
        role="img"
        aria-label={`Calls per hour, simulated. Peak ${max} calls around ${data.reduce((a, b) => (b.calls > a.calls ? b : a), data[0]!).hour}:00.`}
        onMouseLeave={() => setHover(null)}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          const rel = ((e.clientX - rect.left) / rect.width) * w
          const i = Math.round(((rel - padL) / (w - padL - padR)) * (data.length - 1))
          setHover(Math.min(data.length - 1, Math.max(0, i)))
        }}
      >
        {ticks.map((tv) => (
          <g key={tv}>
            <line x1={padL} x2={w - padR} y1={y(tv)} y2={y(tv)} stroke="var(--border)" strokeWidth="1" strokeDasharray={tv === 0 ? undefined : '2 4'} />
            <text x={padL - 6} y={y(tv) + 3} textAnchor="end" fontSize="9" fill="var(--text-faint)" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {tv}
            </text>
          </g>
        ))}

        <motion.path
          d={area}
          fill="var(--accent)"
          fillOpacity={0.08}
          initial={reduce ? undefined : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
        />
        <motion.path
          d={line}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          initial={reduce ? undefined : { pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        />

        {data.map((d, i) =>
          i % 4 === 0 || i === data.length - 1 ? (
            <text key={d.hour} x={x(i)} y={h - 6} textAnchor="middle" fontSize="9" fill="var(--text-faint)" style={{ fontVariantNumeric: 'tabular-nums' }}>
              {String(d.hour).padStart(2, '0')}
            </text>
          ) : null,
        )}

        {hover !== null ? (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={padT} y2={h - padB} stroke="var(--border-strong)" strokeWidth="1" />
            <circle cx={x(hover)} cy={y(data[hover]!.calls)} r="3" fill="var(--accent)" stroke="var(--surface)" strokeWidth="1.5" />
          </g>
        ) : null}
      </svg>

      {hover !== null ? (
        <div
          className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-[6px] border border-border bg-surface px-2 py-1 shadow-[var(--shadow-pop)]"
          style={{
            left: `${(x(hover) / w) * 100}%`,
            top: `${(y(data[hover]!.calls) / h) * 100 - 14}%`,
          }}
        >
          <p className="font-mono text-[11px] text-soft">{String(data[hover]!.hour).padStart(2, '0')}:00</p>
          <p className="text-[12px] font-medium text-text">
            <span data-num>{data[hover]!.calls}</span> calls
          </p>
        </div>
      ) : null}
    </div>
  )
}
