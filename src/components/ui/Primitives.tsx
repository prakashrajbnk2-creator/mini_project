import { motion, useReducedMotion } from 'motion/react'
import * as React from 'react'
import { cn } from '../../lib/cn'
import { DUR, EASE_OUT } from '../../lib/motion'

/* ============================ Skeleton ============================ */

export function Skeleton({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return <div className={cn('skeleton', className)} style={style} aria-hidden />
}

/* ============================ Card ============================ */

export function Card({
  children,
  className,
  as: As = 'section',
  ...props
}: {
  children: React.ReactNode
  className?: string
  as?: React.ElementType
} & React.HTMLAttributes<HTMLElement>) {
  return (
    <As
      className={cn('rounded-[10px] border border-border bg-surface shadow-[var(--shadow-card)] transition-[border-color,box-shadow] duration-[var(--dur-fast)]', className)}
      {...props}
    >
      {children}
    </As>
  )
}

/** Card chrome from the console design: title (with optional icon and one-line subtitle) over a hairline, aside on the right. */
export function CardHeader({
  title,
  subtitle,
  icon,
  aside,
  as: Heading = 'h2',
  className,
}: {
  title: React.ReactNode
  subtitle?: React.ReactNode
  icon?: React.ReactNode
  aside?: React.ReactNode
  as?: 'h1' | 'h2' | 'h3'
  className?: string
}) {
  return (
    <div className={cn('flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-border bg-surface px-5 py-3', className)}>
      <div className="flex min-w-0 items-center gap-2.5">
        {icon ? (
          <span aria-hidden className="grid size-7 shrink-0 place-items-center rounded-[6px] border border-border bg-surface-2 text-accent [&>svg]:size-4">
            {icon}
          </span>
        ) : null}
        <div className="min-w-0">
          <Heading className="text-[15px] leading-6 font-semibold tracking-[-0.01em] text-text">{title}</Heading>
          {subtitle ? <p className="text-[12px] leading-4 text-soft">{subtitle}</p> : null}
        </div>
      </div>
      {aside ? <div className="flex shrink-0 items-center gap-2">{aside}</div> : null}
    </div>
  )
}

/** The accent-lined card used for the two panels that carry a decision. */
export const ACCENT_CARD = 'border-[var(--accent-line)] shadow-[0_0_0_1px_var(--accent-tint),var(--shadow-card)] ring-1 ring-[var(--accent-line)]'

/* ============================ Empty / error states ============================ */

export function EmptyState({
  title,
  body,
  action,
  className,
  icon,
}: {
  title: string
  body: string
  action?: React.ReactNode
  className?: string
  icon?: React.ReactNode
}) {
  return (
    <div className={cn('flex flex-col items-start gap-2.5 px-6 py-10', className)}>
      {icon ? (
        <span className="grid size-10 place-items-center rounded-full border border-border bg-surface-2 text-soft [&>svg]:size-5">
          {icon}
        </span>
      ) : null}
      <p className="text-[14px] font-semibold text-text">{title}</p>
      <p className="max-w-[48ch] text-[13px] leading-relaxed text-soft">{body}</p>
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  )
}

/* ============================ Fine print notice ============================ */

export function Notice({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <p className={cn('text-[11px] leading-4 text-faint', className)}>{children}</p>
  )
}

/* ============================ Theme toggle ============================ */

export function ThemeToggle({ className }: { className?: string }) {
  const [dark, setDark] = React.useState(() => document.documentElement.classList.contains('dark'))

  const toggle = () => {
    const next = !dark
    setDark(next)
    document.documentElement.classList.toggle('dark', next)
    document.documentElement.classList.toggle('light', !next)
    document.documentElement.style.colorScheme = next ? 'dark' : 'light'
    localStorage.setItem('ta-theme', next ? 'dark' : 'light')
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={dark}
      aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      className={cn(
        'inline-flex h-8 items-center gap-2 rounded-[8px] px-2 text-[13px] text-soft',
        'transition-colors duration-[var(--dur-fast)] hover:bg-surface-2 hover:text-text',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        className,
      )}
    >
      <span aria-hidden className="text-[13px]">
        {dark ? (
          <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.4">
            <circle cx="8" cy="8" r="3.2" />
            <path d="M8 1v1.6M8 13.4V15M1 8h1.6M13.4 8H15M3.1 3.1l1.1 1.1M11.8 11.8l1.1 1.1M12.9 3.1l-1.1 1.1M4.2 11.8l-1.1 1.1" strokeLinecap="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.4">
            <path d="M13.2 9.6A5.6 5.6 0 0 1 6.4 2.8a5.6 5.6 0 1 0 6.8 6.8Z" strokeLinejoin="round" />
          </svg>
        )}
      </span>
      {dark ? 'Light' : 'Dark'}
    </button>
  )
}

/* ============================ Page transition wrapper ============================ */

export function PageTransition({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      initial={{ opacity: 0, y: reduce ? 0 : 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: DUR.slow * 0.875, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  )
}

/* ============================ Count-up ============================ */

export function useCountUp(target: number, enabled = true, durationMs = 600) {
  const reduce = useReducedMotion()
  const [value, setValue] = React.useState(enabled && !reduce ? 0 : target)
  const started = React.useRef(false)

  React.useEffect(() => {
    if (!enabled || reduce || started.current) {
      setValue(target)
      return
    }
    started.current = true
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs)
      // easeOutCubic — quick, then settles
      const eased = 1 - Math.pow(1 - p, 3)
      setValue(Math.round(target * eased))
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [enabled, reduce, target, durationMs])

  return value
}

/* ============================ Reveal (landing) ============================ */

/**
 * Scroll reveal for the landing page.
 *
 * Written by hand rather than with `whileInView` on purpose: this component
 * mounts fresh on every route change (sign in, sign out), and Framers
 * viewport observer could miss elements that mount mid-transition, leaving
 * them stuck at opacity 0 until a reload. Here the observer is created after
 * paint, the first frame is applied, and visibility is also checked directly
 * — so content can never be stranded invisible.
 *
 * Only opacity and transform animate. `prefers-reduced-motion` collapses it to
 * a plain opacity fade with no delay.
 */
export function Reveal({
  children,
  delay = 0,
  className,
  as = 'div',
}: {
  children: React.ReactNode
  delay?: number
  className?: string
  as?: 'div' | 'section' | 'li' | 'header'
}) {
  const reduce = useReducedMotion()
  const ref = React.useRef<HTMLElement | null>(null)
  const [shown, setShown] = React.useState(false)

  React.useEffect(() => {
    const el = ref.current
    if (!el) return

    // Reduced motion, or no observer support: show immediately.
    if (reduce || typeof IntersectionObserver === 'undefined') {
      setShown(true)
      return
    }

    const visible = () => {
      const rect = el.getBoundingClientRect()
      const vh = window.innerHeight || document.documentElement.clientHeight
      // already on screen (or above the fold) at mount → reveal without waiting
      return rect.top < vh - 40 && rect.bottom > 0
    }

    if (visible()) {
      setShown(true)
      return
    }

    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setShown(true)
          io.disconnect()
        }
      },
      { rootMargin: '0px 0px -48px 0px', threshold: 0.01 },
    )
    io.observe(el)

    // belt and braces: if anything scrolls the reveal into view without the
    // observer firing (fast jumps, restored scroll positions), catch it.
    const onScroll = () => {
      if (visible()) {
        setShown(true)
        io.disconnect()
        window.removeEventListener('scroll', onScroll)
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })

    return () => {
      io.disconnect()
      window.removeEventListener('scroll', onScroll)
    }
  }, [reduce])

  const Tag = as as 'div'
  return (
    <Tag
      ref={ref as React.Ref<HTMLDivElement>}
      className={className}
      style={{
        opacity: shown ? 1 : 0,
        transform: shown || reduce ? 'none' : 'translate3d(0, 12px, 0)',
        transition: reduce
          ? `opacity 200ms var(--ease-out)`
          : `opacity 400ms var(--ease-out) ${delay}ms, transform 400ms var(--ease-out) ${delay}ms`,
        willChange: shown ? 'auto' : 'opacity, transform',
      }}
    >
      {children}
    </Tag>
  )
}
