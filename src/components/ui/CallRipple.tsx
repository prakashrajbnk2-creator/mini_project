import { motion, useReducedMotion } from 'motion/react'
import { PhoneIncoming } from 'lucide-react'
import { cn } from '../../lib/cn'

/**
 * A quiet incoming-call motif: a phone glyph with two ripple rings,
 * 2.4s apart. Used on the sign-in panel and the console empty states.
 * Paused entirely under prefers-reduced-motion.
 */
export function CallRipple({
  className,
  size = 56,
  tone = 'accent',
}: {
  className?: string
  size?: number
  tone?: 'accent' | 'inverse'
}) {
  const reduce = useReducedMotion()
  const colour = tone === 'inverse' ? '#8FA9FF' : 'var(--accent)'

  return (
    <div
      aria-hidden
      className={cn('relative grid place-items-center', className)}
      style={{ width: size, height: size }}
    >
      {!reduce
        ? [0, 1].map((i) => (
            <motion.span
              key={i}
              className="absolute rounded-full border"
              style={{ width: size, height: size, borderColor: colour }}
              initial={{ scale: 0.55, opacity: 0 }}
              animate={{ scale: [0.55, 1.5], opacity: [0.45, 0] }}
              transition={{
                duration: 2.4,
                ease: 'easeOut',
                repeat: Infinity,
                repeatDelay: 0.2,
                delay: i * 1.2,
              }}
            />
          ))
        : null}
      <span
        className="relative grid place-items-center rounded-full border"
        style={{
          width: size * 0.62,
          height: size * 0.62,
          borderColor: `color-mix(in srgb, ${colour} 35%, transparent)`,
          background: `color-mix(in srgb, ${colour} 10%, transparent)`,
        }}
      >
        <PhoneIncoming
          strokeWidth={1.5}
          style={{ color: colour, width: size * 0.28, height: size * 0.28 }}
        />
      </span>
    </div>
  )
}
