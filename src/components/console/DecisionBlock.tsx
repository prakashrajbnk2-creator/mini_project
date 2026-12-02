import * as React from 'react'
import { CheckCircle2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { AiSuggestion, Level } from '../../lib/types'
import { LEVELS, LEVEL_META } from '../../lib/levels'
import { type DecisionAction, type DecisionState, type Resolved, suggestedLevel } from '../../lib/decision'
import { canAccept } from '../../lib/replay'
import { cn } from '../../lib/cn'
import { Button } from '../ui/Button'
import { Tooltip } from '../ui/Overlays'
import { decisionWording } from '../../lib/suggestion'

const SEGMENT = 'h-8 rounded-[8px] px-2 text-[13px]'
/** Quiet segments inside the track: the pressed one lifts to a white pill, as in the console design. */
const PRESSED =
  'border border-transparent bg-transparent text-soft hover:bg-transparent hover:text-text ' +
  'aria-pressed:border-border aria-pressed:bg-surface aria-pressed:text-text aria-pressed:shadow-[var(--shadow-hair)]'

/**
 * Accept / Change level / Take over, the level picker and the one Dispatch
 * button. Accept is never enabled on a hand-off: it renders from `canAccept`.
 */
export function DecisionBlock({
  suggestion,
  state,
  send,
  resolved,
  showReasonError,
  reasonRef,
  onDispatch,
  cadEnabled,
  failure,
  onRetry,
  retrying,
}: {
  suggestion: AiSuggestion | null
  state: DecisionState
  send: React.Dispatch<DecisionAction>
  resolved: Resolved | null
  showReasonError: boolean
  reasonRef: React.RefObject<HTMLTextAreaElement | null>
  onDispatch: () => void
  cadEnabled: boolean
  /** Set when the last send failed. The decision is kept, so Retry sends the same one. */
  failure: boolean
  onRetry: () => void
  retrying: boolean
}) {
  const words = decisionWording(cadEnabled)
  const handoff = suggestion?.handoff === true
  const waiting = suggestion === null
  const acceptable = canAccept(suggestion)
  const suggested = suggestedLevel(suggestion)
  const accepted = resolved?.kind === 'accept' && state.mode === 'accept'
  // On a hand-off the picker is open from the start; otherwise it follows Change level or Take over.
  const picking = !waiting && (handoff || state.mode === 'change' || state.mode === 'takeover')

  return (
    <div className="flex flex-col gap-3 p-3.5">
      <div role="group" aria-label="Decision" className="grid grid-cols-3 gap-1 rounded-[10px] border border-border bg-surface-2 p-1">
        <Tooltip content={handoff ? 'A hand-off cannot be accepted' : 'Waiting for a suggestion'}>
          <Button
            variant="ghost"
            aria-pressed={accepted}
            aria-disabled={!acceptable || undefined}
            disabled={waiting}
            className={cn(SEGMENT, PRESSED, accepted && 'aria-pressed:border-transparent aria-pressed:bg-accent aria-pressed:text-[var(--accent-contrast)]', !acceptable && 'cursor-not-allowed opacity-50')}
            onClick={() => acceptable && suggestion?.level && send({ type: 'accept', level: suggestion.level })}
          >
            {acceptable && suggestion?.level ? `Accept ${suggestion.level}` : 'Accept'}
          </Button>
        </Tooltip>
        <Button
          variant="ghost"
          aria-pressed={state.mode === 'change' || (handoff && state.mode !== 'takeover')}
          disabled={waiting}
          className={cn(SEGMENT, PRESSED)}
          onClick={() => send({ type: 'change' })}
        >
          Change level
        </Button>
        <Button
          variant="ghost"
          aria-pressed={state.mode === 'takeover'}
          disabled={waiting}
          className={cn(SEGMENT, PRESSED)}
          onClick={() => send({ type: 'takeover' })}
        >
          Take over
        </Button>
      </div>

      {picking ? (
        <div role="radiogroup" aria-label="Level" className="grid grid-cols-5 gap-1.5">
          {LEVELS.map((l) => (
            <LevelChoice key={l} level={l} checked={state.level === l} suggested={suggested === l} onPick={() => send({ type: 'level', level: l })} />
          ))}
        </div>
      ) : null}

      {picking && state.mode === 'change' && !handoff ? (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="override-reason" className="text-[12px] leading-4 font-semibold text-soft">
            Reason
          </label>
          <textarea
            id="override-reason"
            ref={reasonRef}
            rows={2}
            value={state.reason}
            onChange={(e) => send({ type: 'reason', text: e.target.value })}
            aria-invalid={showReasonError || undefined}
            aria-describedby={showReasonError ? 'override-reason-error' : undefined}
            className={cn(
              'w-full resize-none rounded-[10px] border border-border bg-surface px-3 py-2 text-[14px] leading-5 text-text',
              'hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
              showReasonError && 'border-[var(--danger-line)]',
            )}
          />
          {showReasonError ? (
            <p id="override-reason-error" role="alert" className="text-[12px] leading-4 text-danger">
              Add a short reason so the change can be audited
            </p>
          ) : null}
        </div>
      ) : null}

      {failure ? (
        <p role="alert" className="flex items-center justify-between gap-2 rounded-[10px] border border-[var(--danger-line)] bg-[var(--danger-tint)] px-3.5 py-2 text-[13px] leading-5 font-semibold text-danger">
          <span>{words.failed}</span>
          <Button size="sm" variant="secondary" loading={retrying} onClick={onRetry}>
            Retry
          </Button>
        </p>
      ) : null}

      <Button variant="primary" size="lg" full disabled={!resolved} onClick={onDispatch}>
        {resolved ? `${words.button} · ${resolved.level}` : words.pick}
      </Button>
    </div>
  )
}

function LevelChoice({ level, checked, suggested, onPick }: { level: Level; checked: boolean; suggested: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      onClick={onPick}
      className={cn(
        'flex flex-col items-center rounded-[10px] border px-1 py-1.5 transition-colors duration-[var(--dur-fast)]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        checked ? 'border-accent bg-[var(--accent-tint)] text-text' : 'border-border bg-surface text-soft hover:border-border-strong hover:bg-surface-2',
      )}
    >
      <span
        data-num
        className={cn(
          'font-mono text-[15px] leading-5 font-semibold',
          LEVEL_META[level].tone === 'danger' ? 'text-danger' : LEVEL_META[level].tone === 'warn' ? 'text-warn' : 'text-text',
        )}
      >
        {level}
      </span>
      <span className="text-[11px] leading-4">{LEVEL_META[level].word}</span>
      {suggested ? <span className="text-[10px] leading-3 font-semibold text-accent">Suggested</span> : <span className="h-3" aria-hidden />}
    </button>
  )
}

/** The locked state: after a dispatch, or the record of a closed call. */
export function DispatchedLine({ logId, closedLevel, cadEnabled = false }: { logId: string; closedLevel?: Level; cadEnabled?: boolean }) {
  const done = decisionWording(cadEnabled).done
  const back = React.useRef<HTMLAnchorElement>(null)
  React.useEffect(() => {
    if (!closedLevel) back.current?.focus()
  }, [closedLevel])
  return (
    <div className="flex flex-col gap-3 p-3.5">
      <p role="status" className="flex items-center gap-2 rounded-[10px] border border-[var(--ok-line)] bg-[var(--ok-tint)] px-3.5 py-2.5 text-[14px] leading-5 font-semibold text-text">
        <CheckCircle2 aria-hidden className="size-4 shrink-0 text-ok" strokeWidth={1.75} />
        {closedLevel ? `Closed · final level ${closedLevel} · logged as ${logId}` : `${done} · logged as ${logId}`}
      </p>
      <Link
        ref={back}
        to="/console/calls"
        className="inline-flex h-9 items-center justify-center rounded-[10px] border border-border bg-surface px-3.5 text-[14px] font-medium text-text hover:border-border-strong hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        Back to calls
      </Link>
    </div>
  )
}
