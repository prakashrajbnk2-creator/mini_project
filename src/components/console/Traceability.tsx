import { HelpCircle, ListChecks, Search } from 'lucide-react'
import type { AiSuggestion } from '../../lib/types'
import { keywordsHeard, nextQuestions, reasoningLines } from '../../lib/suggestion'
import { cn } from '../../lib/cn'

/** Why this (collapsed), Keywords heard, Ask next. Each part is absent when the backend sent nothing for it. */
export function Traceability({ suggestion }: { suggestion: AiSuggestion }) {
  const why = reasoningLines(suggestion)
  const words = keywordsHeard(suggestion)
  const ask = nextQuestions(suggestion)
  if (why.length + words.length + ask.length === 0) return null
  return (
    <div className="flex flex-col gap-3 text-[13px] leading-5">
      {ask.length > 0 ? (
        <section aria-labelledby="ask-next">
          <h3 id="ask-next" className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">
            <HelpCircle aria-hidden className="size-3" strokeWidth={1.5} />
            Ask next
          </h3>
          <ul className="mt-1 flex flex-col gap-1 text-text">
            {ask.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ul>
        </section>
      ) : null}
      {words.length > 0 ? (
        <section aria-labelledby="keywords-heard">
          <h3 id="keywords-heard" className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">
            <Search aria-hidden className="size-3" strokeWidth={1.5} />
            Keywords heard
          </h3>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {words.map((k) => (
              <li
                key={k.term}
                title={k.rule_ids.join(', ') || undefined}
                data-negated={k.negated ? '' : undefined}
                className={cn(
                  'rounded-full border px-2 py-0.5 text-[12px]',
                  k.red_flag && !k.negated ? 'border-[var(--warn-line)] bg-[var(--warn-tint)] font-semibold text-warn' : 'border-border text-text',
                )}
              >
                {k.red_flag && !k.negated ? 'Red flag: ' : ''}
                {k.negated ? <s className="decoration-2">{k.term}</s> : k.term}
                {k.negated ? <span className="ml-1 text-[11px] font-medium text-soft">negated</span> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {why.length > 0 ? (
        <details className="rounded-[8px] border border-border px-3 py-2">
          <summary className="flex cursor-pointer items-center gap-1.5 text-[12px] font-medium text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
            <ListChecks aria-hidden className="size-3.5 text-faint" strokeWidth={1.5} />
            Why this
          </summary>
          <ol className="mt-2 list-decimal space-y-1 pl-4 text-text">
            {why.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ol>
        </details>
      ) : null}
    </div>
  )
}
