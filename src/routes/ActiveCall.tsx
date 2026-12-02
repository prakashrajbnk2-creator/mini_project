import * as React from 'react'
import { ChevronLeft, Hand, PhoneOff } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, ApiError } from '../lib/api'
import { useAuth } from '../lib/auth'
import { setCallActive } from '../lib/activity'
import { clearCalls, useCallInfo } from '../lib/callstate'
import { CallerInfo, CallKindTag, CallStateChip, RecordedTag } from '../components/console/CallInfoBits'
import { ValidationBanner } from '../components/console/ValidationBanner'
import { useAsync } from '../hooks/useAsync'
import { useReplay } from '../hooks/useReplay'
import { useRule } from '../hooks/useRule'
import type { AiSuggestion, Call, CallStatus, DispatchLogEntry } from '../lib/types'
import { cn } from '../lib/cn'
import { LEVEL_META } from '../lib/levels'
import { buildPayload, decisionReducer, initialDecision, resolveDecision, responseFor, suggestedLevel } from '../lib/decision'
import { clockLabel } from '../lib/replay'
import { Button } from '../components/ui/Button'
import { ACCENT_CARD, Card, CardHeader, Skeleton } from '../components/ui/Primitives'
import { Dialog } from '../components/ui/Overlays'
import { LevelPill, StatusPill } from '../components/ui/Pills'
import { useToast } from '../components/ui/Toast'
import { Transcript } from '../components/console/Transcript'
import { SuggestionCard } from '../components/console/SuggestionCard'
import { LivePanel } from '../components/console/LivePanel'
import { useLiveCall } from '../hooks/useLiveCall'
import { DecisionBlock, DispatchedLine } from '../components/console/DecisionBlock'
import { FailureLines } from '../components/console/FailureLines'
import { LivePanelBoundary } from '../components/console/LivePanelBoundary'
import { audioSettingsVisible } from '../lib/audiohealth'
import { decisionWording, newIdempotencyKey, noteDroppedSuggestion, suppressSuggestions } from '../lib/suggestion'
import type { DispatchPayload } from '../lib/api'

export default function ActiveCallRoute() {
  const { callId = '' } = useParams()
  return callId === 'live' ? <LiveCallPage /> : <ActiveCall />
}

function LiveCallPage() {
  const { session } = useAuth()
  // Device controls, and the browser's own capture, exist only where the adapter needs them.
  const settingsVisible = audioSettingsVisible(session?.deployment_mode, session?.adapter_kind)
  const drop = suppressSuggestions(session ? { role: session.role, mode: session.deployment_mode } : null)
  const live = useLiveCall('main', settingsVisible ? 'both' : 'viewer', drop)
  const [settingsOpen, setSettingsOpen] = React.useState(false)
  const call = React.useMemo<Call>(
    () => ({
      id: 'LIVE',
      scenario_id: 'live',
      status: 'live',
      complaint: null,
      started_at: new Date().toISOString(),
      duration_s: 0,
      transcript: [],
      suggestion: null,
      replay_suggestions: [],
    }),
    [],
  )
  return (
    <CallWorkspace
      call={call}
      feed={{ lines: live.lines, suggestion: live.suggestion, clock: live.elapsed }}
      aside={
        <LivePanelBoundary>
          <LivePanel live={live} settingsVisible={settingsVisible} settingsOpen={settingsOpen} onSettingsOpenChange={setSettingsOpen} />
        </LivePanelBoundary>
      }
      settings={{ visible: settingsVisible, open: () => setSettingsOpen(true) }}
      onEnd={live.stop}
    />
  )
}

function ActiveCall() {
  const { callId = '' } = useParams()
  const [reload, setReload] = React.useState(0)
  const state = useAsync(() => api.getCall(callId), [callId, reload])

  if (state.status === 'loading') return <CallSkeleton />
  if (state.status === 'error' || !state.data) {
    return (
      <Card className="p-8">
        <h1 className="text-[22px] leading-7 font-semibold text-text">This call did not load</h1>
        <p className="mt-2 text-[13px] leading-5 text-soft">Nothing was dispatched.</p>
        <div className="mt-4 flex gap-2">
          <Button onClick={() => setReload((n) => n + 1)}>Retry</Button>
          <Link to="/console/calls" className="inline-flex h-9 items-center px-3.5 text-[14px] text-soft hover:text-text">
            Back to calls
          </Link>
        </div>
      </Card>
    )
  }
  return <CallWorkspace key={`${callId}-${reload}`} call={state.data} />
}

type Feed = { lines: Call['transcript']; suggestion: AiSuggestion | null; clock: number }

function CallWorkspace({
  call,
  feed,
  aside,
  settings,
  onEnd,
}: {
  call: Call
  feed?: Feed
  aside?: React.ReactNode
  settings?: { visible: boolean; open: () => void }
  onEnd?: () => void
}) {
  const navigate = useNavigate()
  const { session } = useAuth()
  const { toast } = useToast()
  const replay = useReplay(call)
  const { clock, lines } = feed ?? replay
  // A dispatcher in shadow mode gets no suggestion. One that arrives anyway is dropped and only counted.
  const suppress = suppressSuggestions(session ? { role: session.role, mode: session.deployment_mode } : null)
  const incoming = (feed ?? replay).suggestion
  React.useEffect(() => {
    if (suppress && incoming) noteDroppedSuggestion()
  }, [suppress, incoming])
  const suggestion = suppress ? null : incoming
  const cad = session?.cad_enabled === true
  const words = decisionWording(cad)
  const rule = useRule(suggestion?.rule_id)

  const [decision, send] = React.useReducer(decisionReducer, initialDecision)
  const [dispatched, setDispatched] = React.useState<DispatchLogEntry | null>(null)
  const [confirm, setConfirm] = React.useState(false)
  const [sending, setSending] = React.useState(false)
  const [ending, setEnding] = React.useState(false)
  const [reasonError, setReasonError] = React.useState(false)
  const [failed, setFailed] = React.useState(false)
  // The payload of the decision being sent, key included. Retry sends this same one.
  const pending = React.useRef<DispatchPayload | null>(null)
  const bannerRef = React.useRef<HTMLDivElement>(null)
  const reasonRef = React.useRef<HTMLTextAreaElement>(null)
  const focusBanner = React.useRef(false)

  const closed = call.status === 'closed'
  const takeover = decision.mode === 'takeover'
  const resolved = resolveDecision(decision, suggestion)
  const handoff = suggestion?.handoff === true

  // A suggestion that changes under a pending choice cancels it.
  React.useEffect(() => {
    if (!resolved) setConfirm(false)
  }, [resolved])

  // A later hand-off overrides an earlier answer: clear the pick, close the dialog, move focus to the banner.
  const previous = React.useRef<AiSuggestion | null>(null)
  React.useEffect(() => {
    const before = previous.current
    previous.current = suggestion
    if (!(before && !before.handoff && suggestion?.handoff) || takeover) return
    send({ type: 'reset' })
    setReasonError(false)
    toast({ title: 'The assistant handed this call to you', tone: 'warn' })
    focusBanner.current = true
    window.setTimeout(() => bannerRef.current?.focus(), 50)
    window.setTimeout(() => {
      focusBanner.current = false
    }, 600)
  }, [suggestion, takeover, toast])

  // A new answer under a stale Accept clears it.
  const level = suggestedLevel(suggestion)
  React.useEffect(() => {
    if (decision.mode === 'accept' && decision.level !== level) send({ type: 'reset' })
  }, [decision.mode, decision.level, level])

  const info = useCallInfo(call.id)
  const testCall = info ? info.test_call : call.test_call !== false
  const [answering, setAnswering] = React.useState(false)
  const answer = async () => {
    setAnswering(true)
    try {
      await api.answerCall(call.id)
    } catch (e) {
      toast({ title: e instanceof ApiError ? e.message : 'Could not answer the call', tone: 'warn' })
    } finally {
      setAnswering(false)
    }
  }

  const open = !closed && !dispatched
  React.useEffect(() => {
    setCallActive(`call:${call.id}`, open)
    return () => setCallActive(`call:${call.id}`, false)
  }, [call.id, open])

  const status: CallStatus = closed || dispatched ? 'closed' : handoff && call.status === 'live' ? 'handoff' : call.status

  const onDispatch = () => {
    if (!resolved) return
    if (resolved.needsReason) {
      setReasonError(true)
      reasonRef.current?.focus()
      return
    }
    setConfirm(true)
  }

  const send_ = async (body: DispatchPayload) => {
    setSending(true)
    try {
      setDispatched(await api.sendDispatch(body))
      pending.current = null
      setFailed(false)
      setConfirm(false)
    } catch (e) {
      // Keep the payload and its key: Retry must be the same decision, not a second one.
      setFailed(true)
      setConfirm(false)
      toast({ title: words.failed, detail: e instanceof Error ? e.message : undefined, tone: 'warn' })
    } finally {
      setSending(false)
    }
  }

  const onConfirm = async () => {
    if (!resolved || !suggestion) return
    pending.current = buildPayload(call.id, session?.user ?? 'unknown', resolved, decision.reason, suggestion, newIdempotencyKey())
    await send_(pending.current)
  }

  const onRetry = async () => {
    if (pending.current) await send_(pending.current)
  }

  const endCall = async () => {
    setEnding(true)
    try {
      if (onEnd) onEnd()
      else await api.endCall(call.id)
      clearCalls()
      toast({ title: 'Call ended. Nothing was dispatched.', tone: 'info' })
      navigate('/console/calls')
    } catch (e) {
      toast({ title: 'Could not end the call', detail: e instanceof Error ? e.message : undefined, tone: 'warn' })
      setEnding(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <header className="sticky top-14 z-30 -mx-5 -mt-6 border-b border-border bg-[color-mix(in_srgb,var(--bg)_88%,transparent)] px-5 py-2.5 backdrop-blur-[10px]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Link
            to="/console/calls"
            className="inline-flex items-center gap-1 text-[12px] font-medium text-soft transition-colors duration-[var(--dur-fast)] hover:text-text"
          >
            <ChevronLeft aria-hidden className="size-3.5" strokeWidth={1.5} />
            Calls
          </Link>
          <span aria-hidden className="text-border-strong">
            /
          </span>
          <h1 className="text-[13px] leading-6 font-medium text-text">
            <span className="font-mono">{call.id}</span>
            {call.complaint ? <span className="font-normal text-soft"> · {call.complaint.charAt(0).toUpperCase() + call.complaint.slice(1)}</span> : null}
          </h1>
          <StatusPill status={status} />
          {info ? <CallStateChip state={info.state} /> : null}
          <CallKindTag test={testCall} />
          {info?.recording ? <RecordedTag days={info.retention_days} /> : null}
          <span data-num className="font-mono text-[12px] tabular-nums text-soft">
            {clockLabel(call.status === 'live' ? clock : call.duration_s)}
          </span>
          {status === 'closed' ? null : (
            <div className="ml-auto flex items-center gap-2">
              {session?.can_answer && info?.state === 'ringing' ? (
                <Button size="sm" variant="primary" loading={answering} onClick={() => void answer()}>
                  Answer
                </Button>
              ) : null}
              <Button size="sm" variant="destructive" icon={<PhoneOff strokeWidth={1.5} />} loading={ending} onClick={endCall}>
                End call
              </Button>
            </div>
          )}
        </div>
        {info ? <CallerInfo info={info} className="mt-2" /> : null}
        <ValidationBanner className="mt-2" />
        <FailureLines className="mt-2" settingsVisible={settings?.visible ?? false} onOpenSettings={settings?.open ?? (() => {})} />
      </header>

      {aside}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[3fr_2fr]">
        <Card className="flex max-h-[42vh] min-h-[220px] flex-col overflow-hidden lg:relative lg:max-h-none">
          <div className="flex min-h-0 flex-1 flex-col lg:absolute lg:inset-0">
            <Transcript
              lines={lines}
              phrases={suggestion?.red_flag_phrases ?? []}
              threshold={session?.asr_confidence_threshold}
              mainLang={call.lang ?? session?.languages[0]}
            />
          </div>
        </Card>

        <div className="flex flex-col gap-3">
          <Card className={cn('overflow-hidden', ACCENT_CARD)}>
            <SuggestionCard suggestion={suggestion} rule={rule} takeover={takeover} readOnly={closed} bannerRef={bannerRef} />
          </Card>
          <Card className={cn('overflow-hidden', ACCENT_CARD)}>
            <CardHeader icon={<Hand />} title="Decision" />
            {closed ? (
              <DispatchedLine logId={call.final_decision?.log_id ?? '—'} closedLevel={call.final_decision?.final_level} />
            ) : dispatched ? (
              <DispatchedLine logId={dispatched.id} cadEnabled={cad} />
            ) : (
              <DecisionBlock
                suggestion={suggestion}
                state={decision}
                send={send}
                resolved={resolved}
                showReasonError={reasonError && resolved?.needsReason === true}
                reasonRef={reasonRef}
                onDispatch={onDispatch}
                cadEnabled={cad}
                failure={failed}
                onRetry={() => void onRetry()}
                retrying={sending}
              />
            )}
          </Card>
        </div>
      </div>

      <Dialog
        open={confirm && resolved !== null}
        onOpenChange={setConfirm}
        title={resolved ? words.confirmTitle(resolved.level, LEVEL_META[resolved.level].word) : words.button}
        description={words.confirmNote}
        onCloseAutoFocus={(e) => {
          if (focusBanner.current) {
            e.preventDefault()
            bannerRef.current?.focus()
          }
        }}
        footer={
          <>
            <Button onClick={() => setConfirm(false)}>Cancel</Button>
            <Button variant="primary" loading={sending} onClick={onConfirm}>
              {words.confirmButton}
            </Button>
          </>
        }
      >
        {resolved ? (
          <dl className="grid grid-cols-[84px_1fr] items-center gap-x-3 gap-y-2.5 text-[14px] leading-5">
            <dt className="text-soft">Level</dt>
            <dd>
              <LevelPill level={resolved.level} />
            </dd>
            <dt className="text-soft">Response</dt>
            <dd className="text-text">{responseFor(resolved.level, rule)}</dd>
            <dt className="text-soft">Suggested</dt>
            <dd className="text-text">{resolved.suggested ?? 'none (hand-off)'}</dd>
          </dl>
        ) : null}
      </Dialog>
    </div>
  )
}

function CallSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" role="status" aria-label="Loading call">
      <Skeleton className="h-8 w-full" />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[3fr_2fr]">
        <Skeleton className="h-[420px] w-full rounded-[10px]" />
        <div className="flex flex-col gap-4">
          <Skeleton className="h-[300px] w-full rounded-[10px]" />
          <Skeleton className="h-[140px] w-full rounded-[10px]" />
        </div>
      </div>
    </div>
  )
}
