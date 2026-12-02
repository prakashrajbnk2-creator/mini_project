import type { RiskCoveragePoint, SystemId } from '../../lib/types'

export interface RiskSeries {
  system: SystemId
  points: RiskCoveragePoint[]
}

const W = 560
const H = 240
const M = { l: 44, r: 36, t: 12, b: 36 }

/** Dash patterns tell the lines apart without relying on colour. */
const DASH: Record<SystemId, string | undefined> = { B0: '2 4', B1: '6 4', B2: '10 3 2 3', B3: undefined }

const x = (v: number) => M.l + v * (W - M.l - M.r)
const y = (v: number) => H - M.b - v * (H - M.t - M.b)

/** Selective risk (error rate on answered calls) against coverage, one line per system. */
export function RiskCoverage({ series }: { series: RiskSeries[] }) {
  const drawn = series.filter((s) => s.points.length > 0)
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Risk against coverage for ${drawn.map((s) => s.system).join(', ')}`}
      className="h-auto w-full max-w-[640px]"
    >
      {[0, 0.5, 1].map((t) => (
        <g key={t}>
          <line x1={M.l} x2={W - M.r} y1={y(t)} y2={y(t)} stroke="var(--border)" />
          <text x={M.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--text-faint)">
            {Math.round(t * 100)}%
          </text>
          <text x={x(t)} y={H - M.b + 16} textAnchor="middle" fontSize="11" fill="var(--text-faint)">
            {Math.round(t * 100)}%
          </text>
        </g>
      ))}
      <text x={(M.l + W - M.r) / 2} y={H - 4} textAnchor="middle" fontSize="11" fill="var(--text-soft)">
        Coverage
      </text>
      <text x={12} y={M.t + 8} fontSize="11" fill="var(--text-soft)">
        Risk
      </text>
      {drawn.map((s) => {
        const pts = [...s.points].sort((a, b) => a.coverage - b.coverage)
        const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(p.coverage)},${y(p.risk)}`).join(' ')
        const last = pts[pts.length - 1]!
        return (
          <g key={s.system}>
            <path
              d={d}
              fill="none"
              stroke={s.system === 'B3' ? 'var(--accent)' : 'var(--text-soft)'}
              strokeWidth={2}
              strokeDasharray={DASH[s.system]}
            />
            <text x={x(last.coverage) + 6} y={y(last.risk) + 4} fontSize="11" fontWeight={600} fill="var(--text)">
              {s.system}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
