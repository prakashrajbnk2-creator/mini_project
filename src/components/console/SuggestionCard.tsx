import * as React from 'react'
import { AlertTriangle, BookOpen, Pause, ShieldAlert, ShieldCheck } from 'lucide-react'
import type { AiSuggestion, Rule } from '../../lib/types'
import { REASON_LABELS } from '../../lib/types'
import { responseFor } from '../../lib/decision'
import { LevelPill, VerifiedMark } from '../ui/Pills'
import { CardHeader, Skeleton } from '../ui/Primitives'
import { RuleSheet } from './RuleSheet'
import { Traceability } from './Traceability'
import { sourceLine } from '../../lib/suggestion'

/**
 * The suggestion, and nothing else: priority, citation, confidence and, on a
 * hand-off, the reason. The card renders from `handoff`; it never decides
 * that itself and shows no level on a hand-off.
 *
 * `rule` is undefined while the rule loads, null when the KB has none.
 */
export function SuggestionCard({
  suggestion,
  rule,
  takeover,
  readOnly,
  bannerRef,
}: {
  suggestion: AiSuggestion | null
  rule: Rule | null | undefined
  takeover: boolean
  /** Closed call: show the record, not a prompt. */
  readOnly?: boolean
  bannerRef: React.RefObject<HTMLDivElement | null>
}) {
  if (takeover) return <Line>You have this call. The AI is paused.</Line>
  if (!suggestion) return <Line>Waiting for the first suggestion</Line>
  if (suggestion.handoff) return <HandoffBanner suggestion={suggestion} readOnly={readOnly} bannerRef={bannerRef} />
  return <Answered suggestion={suggestion} rule={rule} />
}

function Line({ children }: { children: React.ReactNode }) {
  return (
    <>
      <CardHeader icon={<ShieldCheck />} title="Suggested priority" />
      <div className="px-5 py-4">
        <p
          role="status"
          className="flex items-center gap-2 rounded-[10px] border border-border bg-surface-2 px-3.5 py-3 text-[13px] leading-5 text-soft"
        >
          <Pause aria-hidden className="size-4 shrink-0 text-faint" strokeWidth={1.5} />
          {children}
        </p>
      </div>
    </>
  )
}

/* ------------------------------ hand-off ------------------------------ */

function HandoffBanner({
  suggestion: s,
  readOnly,
  bannerRef,
}: {
  suggestion: AiSuggestion
  readOnly?: boolean
  bannerRef: React.RefObject<HTMLDivElement | null>
}) {
  const showRule = s.rule_id && !s.reason_codes.includes('CITATION_FAILED')
  return (
    <>
      <div
        ref={bannerRef}
        tabIndex={-1}
        role="group"
        aria-labelledby="handoff-title"
        className="rounded-t-[9px] border-b border-[var(--warn-line)] bg-[var(--warn-tint)] px-5 py-3.5 outline-none focus-visible:-outline-offset-2 focus-visible:outline-2 focus-visible:outline-accent"
      >
        <p id="handoff-title" className="flex items-center gap-2 text-[13px] leading-5 font-semibold text-warn">
          <AlertTriangle aria-hidden className="size-4 shrink-0" strokeWidth={1.75} />
          Handed to you
        </p>
        <ul className="mt-1.5 flex flex-col gap-1">
          {s.reason_codes.map((code) => (
            <li key={code} className="text-[16px] leading-6 font-semibold text-text">
              {REASON_LABELS[code]}
              {code === 'RED_FLAG' && s.red_flag_phrases.length > 0 ? (
                <span className="ml-1.5 text-[14px] font-normal text-soft">
                  {s.red_flag_phrases.map((p) => `“${p}”`).join(', ')}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-col gap-3 px-5 py-4">
        {showRule ? (
          <p className="rounded-[10px] border border-border bg-surface-2 px-3.5 py-2.5 text-[13px] leading-5 text-soft">
            <BookOpen aria-hidden className="mr-2 inline size-3.5 align-[-2px] text-faint" strokeWidth={1.5} />
            Closest rule <span className="font-mono text-text">{s.rule_id}</span> <span className="text-faint">(not accepted)</span>
          </p>
        ) : null}
        <Traceability suggestion={s} />
        {readOnly ? null : <p className="text-[14px] leading-5 font-semibold text-text">Choose the level yourself.</p>}
      </div>
    </>
  )
}

/* ------------------------------ answered ------------------------------ */

function Answered({ suggestion: s, rule }: { suggestion: AiSuggestion; rule: Rule | null | undefined }) {
  const [sheet, setSheet] = React.useState(false)
  const quote = s.citation?.supporting_sentences[0]?.text
  return (
    <>
      <CardHeader icon={<ShieldCheck />} title="Suggested priority" />
      <div className="flex flex-col gap-3 px-5 py-3.5">
        <div className="flex items-center justify-between gap-3">
          <LevelPill level={s.level} size="lg" />
          <p className="text-right">
            <span className="label block">Confidence</span>
            <span data-num className="font-mono text-[22px] leading-7 font-medium text-text">
              {Math.round(s.confidence * 100)}%
            </span>
          </p>
        </div>

        <dl className="grid grid-cols-[76px_1fr] gap-x-3 gap-y-2.5 rounded-[10px] border border-border bg-surface-2 px-3.5 py-3 text-[14px] leading-5">
          <Fact label="Send" value={rule && s.level ? responseFor(s.level, rule) : undefined} loading={rule === undefined} />
          <Fact label="Tell caller" value={rule ? cap(rule.pre_arrival) : undefined} loading={rule === undefined} />
        </dl>

        <div className="overflow-hidden rounded-[10px] border border-border">
          <div className="flex items-center gap-x-3 px-3.5 py-2.5">
            <span className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-[999px] border border-border bg-surface px-2 py-1 text-[11px] font-medium text-soft">
              <BookOpen aria-hidden className="size-3 shrink-0" strokeWidth={1.5} />
              <span className="sr-only">Rule </span>
              <span className="shrink-0 font-mono whitespace-nowrap text-text">{s.rule_id}</span>
              {rule ? (
                <>
                  {' '}
                  <span aria-hidden className="text-faint">
                    ·
                  </span>{' '}
                  <span className="min-w-0 truncate">{rule.title}</span>
                </>
              ) : null}
            </span>
            <span className="ml-auto flex shrink-0 items-center gap-3">
              <VerifiedMark ok={s.citation?.verified === true} />
              {rule ? (
                <button
                  type="button"
                  onClick={() => setSheet(true)}
                  className="rounded-[4px] text-[12px] font-medium text-accent underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  View rule
                </button>
              ) : null}
            </span>
          </div>
          {quote ? (
            <p className="mx-3.5 mb-3 rounded-[6px] border-l-2 border-[var(--accent-line)] bg-surface-2 py-2 pl-2.5 pr-2 text-[13px] leading-5 text-text">
              {`“${quote}”`}
            </p>
          ) : null}
          {rule ? <Source rule={rule} /> : null}
        </div>
        <Traceability suggestion={s} />
      </div>
      {rule ? <RuleSheet rule={rule} open={sheet} onOpenChange={setSheet} /> : null}
    </>
  )
}

function Source({ rule }: { rule: Rule }) {
  const l = sourceLine(rule)
  return (
    <div className="flex flex-col gap-1 border-t border-border bg-surface-2 px-3.5 py-2 text-[12px] leading-4 text-soft">
      <p>
        <span className="text-faint">Source </span>
        {l.source}
      </p>
      <p className="flex flex-wrap items-center gap-x-2">
        <span>{l.review}</span>
        {l.validated ? null : (
          <span className="inline-flex items-center gap-1 font-semibold text-warn">
            <ShieldAlert aria-hidden className="size-3.5 shrink-0" strokeWidth={1.5} />
            Not clinically validated
          </span>
        )}
      </p>
    </div>
  )
}

function Fact({ label, value, loading }: { label: string; value?: string; loading: boolean }) {
  return (
    <>
      <dt className="text-[12px] leading-5 text-faint">{label}</dt>
      <dd className="text-text">{loading ? <Skeleton className="h-4 w-48" /> : (value ?? '—')}</dd>
    </>
  )
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
