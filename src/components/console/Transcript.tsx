import * as React from 'react'
import { motion, useReducedMotion } from 'motion/react'
import type { TranscriptLine } from '../../lib/types'
import { clockLabel, splitByPhrases } from '../../lib/replay'
import { heardUnclearly, isPartial, langTagFor } from '../../lib/transcript'
import { cn } from '../../lib/cn'
import { EASE_OUT } from '../../lib/motion'
import { CardHeader } from '../ui/Primitives'

/**
 * The transcript, exactly as given. Only the phrases in `phrases` are marked,
 * and only on caller lines. The mark is an underline plus the words "Red flag"
 * on hover and focus, so it never depends on colour alone. A partial line is lighter and is
 * replaced by id when final. A line under the backend's confidence threshold gets a dotted
 * underline and the words "Heard unclearly" on hover, on focus and in its aria-label.
 */
export function Transcript({
  lines,
  phrases,
  threshold,
  mainLang,
}: {
  lines: TranscriptLine[]
  phrases: string[]
  threshold?: number
  mainLang?: string
}) {
  const ref = React.useRef<HTMLDivElement>(null)
  const stick = React.useRef(true)
  const reduce = useReducedMotion()

  // Follow the newest line unless the reader has scrolled up.
  React.useLayoutEffect(() => {
    const el = ref.current
    if (el && stick.current) el.scrollTop = el.scrollHeight
  }, [lines.length])

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <CardHeader title="Transcript" />
      <div
        ref={ref}
        role="log"
        aria-live="polite"
        aria-label="Transcript"
        tabIndex={0}
        onScroll={(e) => {
          const el = e.currentTarget
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24
        }}
        className="quiet-scroll min-h-0 flex-1 overflow-y-auto px-5 py-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
      >
        <ol className="flex flex-col gap-3.5">
          {lines.map((line) => {
            const partial = isPartial(line)
            const unclear = heardUnclearly(line, threshold)
            const tag = langTagFor(line, mainLang)
            const body = line.speaker === 'caller' ? <Marked text={line.text} phrases={phrases} /> : line.text
            return (
            <motion.li
              key={line.id}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: EASE_OUT }}
              className={cn('flex gap-3', partial && 'opacity-60')}
              data-partial={partial ? '' : undefined}
            >
              <span data-num className="w-[48px] shrink-0 pt-0.5 font-mono text-[11px] tabular-nums text-faint">
                {clockLabel(line.at)}
              </span>
              <div className="min-w-0">
                <p
                  className={cn(
                    'text-[11px] leading-4 font-semibold uppercase tracking-[0.06em]',
                    line.speaker === 'caller' ? 'text-faint' : 'text-soft',
                  )}
                >
                  {line.speaker === 'caller' ? 'Caller' : 'Dispatcher'}
                  {tag ? (
                    <span data-testid="lang-tag" className="ml-2 rounded-[4px] border border-border px-1 font-mono text-[10px] font-medium normal-case tracking-normal text-soft">
                      {tag}
                    </span>
                  ) : null}
                  {partial ? <span className="sr-only"> (still being transcribed)</span> : null}
                </p>
                <p lang={line.lang ?? mainLang} className="mt-0.5 text-[13.5px] leading-[22px] text-text">
                  {unclear ? <Unclear>{body}</Unclear> : body}
                </p>
              </div>
            </motion.li>
            )
          })}
        </ol>
      </div>
    </div>
  )
}

function Marked({ text, phrases }: { text: string; phrases: string[] }) {
  return (
    <>
      {splitByPhrases(text, phrases).map((part, i) =>
        part.flag ? (
          <mark
            key={i}
            tabIndex={0}
            aria-label={`Red flag: ${part.text}`}
            className={cn(
              'group relative rounded-[3px] bg-[var(--warn-tint)] px-0.5 font-semibold text-text',
              'underline decoration-warn decoration-2 underline-offset-[3px]',
              'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent',
            )}
          >
            {part.text}
            <span
              aria-hidden
              className="pointer-events-none absolute -top-6 left-0 hidden whitespace-nowrap rounded-[4px] border border-[var(--warn-line)] bg-surface px-1.5 py-0.5 text-[11px] leading-4 font-semibold text-warn group-hover:block group-focus-visible:block"
            >
              Red flag
            </span>
          </mark>
        ) : (
          <React.Fragment key={i}>{part.text}</React.Fragment>
        ),
      )}
    </>
  )
}

function Unclear({ children }: { children: React.ReactNode }) {
  return (
    <span
      role="group"
      tabIndex={0}
      aria-label="Heard unclearly"
      data-unclear
      className={cn(
        'group relative underline decoration-dotted decoration-soft decoration-2 underline-offset-[3px]',
        'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent',
      )}
    >
      {children}
      <span
        aria-hidden
        className="pointer-events-none absolute -top-6 left-0 hidden whitespace-nowrap rounded-[4px] border border-border bg-surface px-1.5 py-0.5 text-[11px] leading-4 font-semibold text-soft group-hover:block group-focus-visible:block"
      >
        Heard unclearly
      </span>
    </span>
  )
}
