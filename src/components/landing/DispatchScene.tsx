import * as React from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import { cn } from '../../lib/cn'
import { EASE_IN_OUT } from '../../lib/motion'

/* ==================================================================
   Dispatch background scene.

   One cycle tells the product's story in the background: a call comes
   in (ping), the assistant matches a rule, a route is traced from the
   station to the caller, and a unit travels it.

   Quiet by design: accent only, low opacity, one 11s cycle, paused when
   off-screen or under prefers-reduced-motion. Decorative: aria-hidden.
   ================================================================== */

const W = 1200
const H = 720
const CYCLE = 11 // seconds

const COLS = [0, 118, 246, 372, 500, 628, 754, 882, 1010, 1138, 1266]
const ROWS = [0, 108, 232, 352, 470, 592, 712]

/** City blocks between the roads, inset a little so streets stay visible. */
function buildBlocks() {
  const out: { x: number; y: number; w: number; h: number }[] = []
  for (let r = 0; r < ROWS.length - 1; r++) {
    for (let c = 0; c < COLS.length - 1; c++) {
      const w = COLS[c + 1]! - COLS[c]!
      const h = ROWS[r + 1]! - ROWS[r]!
      // vary the inset so it reads like a built-up district, not graph paper
      const insetX = 7 + ((c * 3 + r * 5) % 7)
      const insetY = 6 + ((c * 5 + r * 3) % 8)
      out.push({
        x: COLS[c]! + insetX,
        y: ROWS[r]! + insetY,
        w: Math.max(18, w - insetX * 2),
        h: Math.max(16, h - insetY * 2),
      })
    }
  }
  return out
}

const BLOCKS = buildBlocks()

/** The dispatched route: station → east → north → east to the caller. */
const ROUTE = 'M246 470 H500 Q522 470 522 448 V232 Q522 210 544 210 H882'
const STATION = { x: 246, y: 470 }
const CALLER = { x: 882, y: 210 }

export function DispatchScene({
  className,
  variant = 'hero',
  drive = 'loop',
}: {
  className?: string
  /** hero: full scene. band: same scene, masked so text stays readable. */
  variant?: 'hero' | 'band'
  /**
   * loop: the 11s dispatch story (hero).
   * scroll: the route is traced by scroll position instead, so the section
   * reveals itself as you move through it. Cheaper, and it ties motion to
   * the reader's own input.
   */
  drive?: 'loop' | 'scroll'
}) {
  const reduce = useReducedMotion()
  const ref = React.useRef<HTMLDivElement>(null)
  const [inView, setInView] = React.useState(true)

  React.useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setInView(Boolean(e?.isIntersecting)), {
      rootMargin: '140px',
    })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  const run = !reduce && inView && drive === 'loop'

  // scroll-linked tracing: 0 → 1 as the section crosses the viewport
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const traceRaw = useTransform(scrollYProgress, [0.08, 0.62], [0, 1])
  const trace = useTransform(traceRaw, (v) => Math.max(0, Math.min(1, v)))
  const unitAt = useTransform(trace, (v) => `${(v * 100).toFixed(1)}%`)
  const scrollDriven = drive === 'scroll' && !reduce
  const loop = {
    duration: CYCLE,
    ease: EASE_IN_OUT,
    repeat: Infinity,
    repeatDelay: 0.4,
  } as const

  return (
    <div ref={ref} aria-hidden className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)}>
      {/* accent wash + a second, cooler wash so the scene has some depth */}
      <div className="absolute inset-0 bg-[radial-gradient(110%_80%_at_82%_6%,var(--accent-tint),transparent_58%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(80%_60%_at_12%_96%,color-mix(in_srgb,var(--ok)_7%,transparent),transparent_60%)]" />

      {/* district grid, drawn faintly and drifting a few pixels over 40s */}
      <motion.svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 size-full"
        fill="none"
        initial={false}
        animate={run ? { x: [0, -6, 0], y: [0, 4, 0] } : { x: 0, y: 0 }}
        transition={run ? { duration: 40, ease: 'linear', repeat: Infinity } : { duration: 0 }}
      >
        <defs>
          <linearGradient id="routeInk" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.18" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.75" />
          </linearGradient>
          <radialGradient id="unitGlow">
            <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.5" />
            <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* blocks */}
        <g>
          {BLOCKS.map((b, i) => (
            <rect
              key={i}
              x={b.x}
              y={b.y}
              width={b.w}
              height={b.h}
              rx="2.5"
              fill="var(--accent)"
              fillOpacity={i % 7 === 0 ? 0.05 : 0.028}
              stroke="var(--accent)"
              strokeOpacity="0.1"
              strokeWidth="1"
            />
          ))}
        </g>

        {/* roads: brighter than the blocks so the grid reads as streets */}
        <g stroke="var(--accent)" strokeOpacity="0.2" strokeWidth="1.4">
          {COLS.slice(1, -1).map((x) => (
            <path key={`c${x}`} d={`M${x} -20 V${H + 20}`} />
          ))}
          {ROWS.slice(1, -1).map((y) => (
            <path key={`r${y}`} d={`M-20 ${y} H${W + 20}`} />
          ))}
        </g>
        {/* one arterial road, slightly heavier */}
        <path d={`M-20 ${ROWS[4]} H${W + 20}`} stroke="var(--accent)" strokeOpacity="0.16" strokeWidth="3" />
        <path d={`M${COLS[6]} -20 V${H + 20}`} stroke="var(--accent)" strokeOpacity="0.16" strokeWidth="3" />

        {/* intersection dots, very faint */}
        <g fill="var(--accent)" fillOpacity="0.14">
          {ROWS.slice(1, -1).flatMap((y) =>
            COLS.slice(1, -1).map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.5" />),
          )}
        </g>

        {/* the dispatched route */}
        <path d={ROUTE} stroke="var(--accent)" strokeOpacity="0.22" strokeWidth="1.5" strokeDasharray="5 6" strokeLinecap="round" />
        {scrollDriven ? (
          <motion.path
            d={ROUTE}
            stroke="url(#routeInk)"
            strokeWidth="2.5"
            strokeLinecap="round"
            style={{ pathLength: trace }}
          />
        ) : (
          <motion.path
            d={ROUTE}
            stroke="url(#routeInk)"
            strokeWidth="2.5"
            strokeLinecap="round"
            initial={false}
            animate={run ? { pathLength: [0, 1, 1, 0] } : { pathLength: 1 }}
            transition={run ? { ...loop, times: [0, 0.46, 0.9, 1] } : { duration: 0 }}
          />
        )}

        {/* station */}
        <circle cx={STATION.x} cy={STATION.y} r="12" fill="var(--accent)" fillOpacity="0.1" />
        <circle cx={STATION.x} cy={STATION.y} r="4" fill="var(--accent)" fillOpacity="0.5" />
        <circle cx={STATION.x} cy={STATION.y} r="1.6" fill="var(--bg)" fillOpacity="0.9" />

        {/* the call coming in */}
        {!reduce
          ? [0, 1].map((i) => (
              <motion.circle
                key={i}
                cx={CALLER.x}
                cy={CALLER.y}
                r="10"
                stroke="var(--accent)"
                strokeWidth="1.75"
                initial={false}
                animate={{ scale: [1, 3.2], opacity: [0.55, 0] }}
                transition={{ duration: 2.6, ease: 'easeOut', repeat: Infinity, repeatDelay: 0.1, delay: i * 1.3 }}
                style={{ transformOrigin: `${CALLER.x}px ${CALLER.y}px` }}
              />
            ))
          : null}
        <circle cx={CALLER.x} cy={CALLER.y} r="5" fill="var(--accent)" fillOpacity="0.75" />
        <circle cx={CALLER.x} cy={CALLER.y} r="2" fill="var(--bg)" />

        {/* the unit travelling the route */}
        {scrollDriven ? (
          <motion.g
            style={
              {
                offsetPath: `path('${ROUTE}')`,
                offsetRotate: 'auto',
                offsetDistance: unitAt,
              } as unknown as React.CSSProperties
            }
          >
            <circle r="16" fill="url(#unitGlow)" />
            <circle r="5" fill="var(--accent)" fillOpacity="0.9" />
            <circle r="1.8" fill="var(--bg)" />
          </motion.g>
        ) : run ? (
          <motion.g
            initial={false}
            animate={{ offsetDistance: ['0%', '0%', '100%', '100%'] }}
            transition={{ ...loop, times: [0, 0.5, 0.88, 1] }}
            style={{ offsetPath: `path('${ROUTE}')`, offsetRotate: 'auto' } as React.CSSProperties}
          >
            <circle r="16" fill="url(#unitGlow)" />
            <circle r="5" fill="var(--accent)" fillOpacity="0.9" />
            <circle r="1.8" fill="var(--bg)" />
          </motion.g>
        ) : null}
      </motion.svg>

      {/* fade the scene into the page instead of stopping dead */}
      <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-b from-transparent to-[var(--bg)]" />
      {variant === 'hero' ? (
        <>
          {/* keep the left copy column clean and fade into the product surface on the right */}
          <div className="absolute inset-0 bg-[linear-gradient(90deg,var(--bg)_0%,color-mix(in_srgb,var(--bg)_72%,transparent)_26%,transparent_52%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(70%_60%_at_76%_46%,color-mix(in_srgb,var(--bg)_55%,transparent),transparent_70%)]" />
        </>
      ) : null}
      {variant === 'band' ? (
        <>
          {/* keep the middle readable: fade the map out where the copy sits */}
          <div className="absolute inset-0 bg-[linear-gradient(90deg,var(--bg)_0%,transparent_22%,transparent_78%,var(--bg)_100%)]" />
          <div className="absolute inset-0 bg-[linear-gradient(180deg,color-mix(in_srgb,var(--bg)_45%,transparent),transparent_35%,transparent_70%,color-mix(in_srgb,var(--bg)_60%,transparent))]" />
        </>
      ) : null}
    </div>
  )
}
