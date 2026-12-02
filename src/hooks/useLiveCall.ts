import * as React from 'react'
import type { AiSuggestion, TranscriptLine } from '../lib/types'
import { liveUrl, type KeywordHit, type LiveEvent, type LiveRole, type NoiseReading } from '../lib/live'
import { applyEvent } from '../lib/replay'
import { applyTranscriptLine } from '../lib/transcript'
import { clearHealth, publishHealth, setReconnecting } from '../lib/audiohealth'
import { noteDroppedSuggestion } from '../lib/suggestion'
import { useAudioCapture } from './useAudioCapture'
import { setCallActive } from '../lib/activity'
import { isNewSequence, reconnectDelay } from '../lib/resilience'

export type LiveLink = 'idle' | 'connecting' | 'open' | 'error'

/**
 * One live session: captures audio (role source or both), streams it to the backend, and folds
 * the events that come back. Nothing is invented here: no backend means no transcript and no
 * suggestion, and the panel says so. A hand-off is never replaced by an answer (applyEvent).
 */
export function useLiveCall(session = 'main', role: LiveRole = 'both', dropSuggestions = false) {
  const ws = React.useRef<WebSocket | null>(null)
  const reconnectTimer = React.useRef<number | undefined>(undefined)
  const reconnectAttempt = React.useRef(0)
  const shouldReconnect = React.useRef(false)
  const lastSeq = React.useRef<number | undefined>(undefined)
  const connectRef = React.useRef<() => Promise<void>>(async () => {})
  const [link, setLink] = React.useState<LiveLink>('idle')
  const [lines, setLines] = React.useState<TranscriptLine[]>([])
  const [suggestion, setSuggestion] = React.useState<AiSuggestion | null>(null)
  const [hits, setHits] = React.useState<KeywordHit[]>([])
  const [backendNoise, setBackendNoise] = React.useState<NoiseReading | null>(null)
  const [dispatcherLevel, setDispatcherLevel] = React.useState<number | null>(null)
  const [callerLevel, setCallerLevel] = React.useState<number | null>(null)
  const [sourceUp, setSourceUp] = React.useState(false)
  const [elapsed, setElapsed] = React.useState(0)
  const startedAt = React.useRef(0)

  const capture = useAudioCapture((frame) => {
    if (ws.current?.readyState === WebSocket.OPEN) ws.current.send(frame)
  })
  const stopCapture = capture.stop

  const onEvent = React.useCallback((ev: LiveEvent) => {
    if (ev.type === 'transcript') {
      // The line carries its own `final`; the event's flag is the fallback for older backends.
      const line = ev.line.final === undefined ? { ...ev.line, final: ev.final } : ev.line
      setLines((cur) => applyTranscriptLine(cur, line))
    } else if (ev.type === 'noise') {
      if (ev.reading.leg === 'dispatcher') setDispatcherLevel(ev.reading.dbfs ?? null)
      else {
        setBackendNoise(ev.reading)
        setCallerLevel(ev.reading.dbfs ?? null)
      }
    } else if (ev.type === 'health') publishHealth(ev.kind, ev.active)
    else if (ev.type === 'keywords') setHits(ev.hits)
    else if (ev.type === 'suggestion') {
      // Shadow mode: a dispatcher gets no suggestion. Drop it and count it; keep nothing of it.
      if (dropSuggestions) {
        noteDroppedSuggestion()
        return
      }
      setSuggestion((cur) => applyEvent(cur, { after_turn: 0, suggestion: { ...ev.suggestion, reasoning: ev.suggestion.reasoning ?? ev.reasoning } }))
    } else if (ev.type === 'state') setSourceUp(ev.state === 'source_connected')
  }, [dropSuggestions])

  const scheduleReconnect = React.useCallback(() => {
    if (!shouldReconnect.current || reconnectTimer.current !== undefined) return
    setReconnecting(true)
    setLink('connecting')
    reconnectTimer.current = window.setTimeout(() => {
      reconnectTimer.current = undefined
      void connectRef.current()
    }, reconnectDelay(reconnectAttempt.current++))
  }, [])

  const connectSocket = React.useCallback(() => {
    let finishOpening = () => {}
    const opening = new Promise<void>((resolve) => {
      finishOpening = resolve
    })
    if (!shouldReconnect.current) return Promise.resolve()

    let sock: WebSocket
    try {
      sock = new WebSocket(liveUrl(session, role, lastSeq.current))
    } catch {
      setLink('error')
      finishOpening()
      scheduleReconnect()
      return opening
    }
    sock.binaryType = 'arraybuffer'
    ws.current = sock
    sock.onopen = () => {
      reconnectAttempt.current = 0
      setReconnecting(false)
      setLink('open')
      finishOpening()
    }
    sock.onmessage = (m) => {
      if (typeof m.data !== 'string') return
      try {
        const ev = JSON.parse(m.data) as LiveEvent & { seq?: unknown }
        if (!isNewSequence(ev.seq, lastSeq.current ?? -1)) return
        lastSeq.current = ev.seq
        onEvent(ev)
      } catch {
        /* ignore malformed or unsequenced frames */
      }
    }
    sock.onerror = () => setLink('error')
    sock.onclose = () => {
      if (ws.current === sock) ws.current = null
      finishOpening()
      if (shouldReconnect.current) scheduleReconnect()
      else setLink('idle')
    }
    return opening
  }, [session, role, onEvent, scheduleReconnect])
  React.useEffect(() => {
    connectRef.current = connectSocket
  }, [connectSocket])

  const start = React.useCallback(async () => {
    if (shouldReconnect.current) return
    shouldReconnect.current = true
    reconnectAttempt.current = 0
    lastSeq.current = undefined
    setLink('connecting')
    const opening = connectRef.current()
    await Promise.race([opening, new Promise<void>((resolve) => window.setTimeout(resolve, 2500))])
    if (!shouldReconnect.current) return
    startedAt.current = performance.now()
    if (role !== 'viewer') await capture.start()
  }, [role, capture])

  const stop = React.useCallback(() => {
    shouldReconnect.current = false
    window.clearTimeout(reconnectTimer.current)
    reconnectTimer.current = undefined
    capture.stop()
    ws.current?.close()
    ws.current = null
    setLink('idle')
    setLines([])
    setSuggestion(null)
    setHits([])
    setBackendNoise(null)
    setDispatcherLevel(null)
    setCallerLevel(null)
    setSourceUp(false)
    setElapsed(0)
    lastSeq.current = undefined
    setReconnecting(false)
    clearHealth()
  }, [capture])

  const active = link === 'connecting' || link === 'open' || capture.running
  React.useEffect(() => {
    setCallActive(`live:${session}:${role}`, active)
    return () => setCallActive(`live:${session}:${role}`, false)
  }, [active, session, role])
  React.useEffect(() => () => {
      shouldReconnect.current = false
      window.clearTimeout(reconnectTimer.current)
      reconnectTimer.current = undefined
      stopCapture()
      ws.current?.close()
      ws.current = null
      setReconnecting(false)
      clearHealth()
    }, [stopCapture])
  React.useEffect(() => {
    if (!active) return
    const id = window.setInterval(() => setElapsed((performance.now() - startedAt.current) / 1000), 500)
    return () => window.clearInterval(id)
  }, [active])
  // Keywords come on the suggestion; an older backend sends them as their own event.
  const shown = React.useMemo(() => (suggestion ? { ...suggestion, keywords: suggestion.keywords ?? hits } : null), [suggestion, hits])
  const noise = backendNoise ?? capture.noise
  // The dispatcher's own microphone is the dispatcher leg while capturing; otherwise the backend's reading.
  const levels = { caller: callerLevel, dispatcher: capture.running ? capture.dbfs : dispatcherLevel }
  return { link, lines, suggestion: shown, noise, levels, sourceUp, elapsed, capture, start, stop, active }
}
export type LiveCall = ReturnType<typeof useLiveCall>
