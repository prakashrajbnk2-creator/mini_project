import * as React from 'react'
import type { Call } from '../lib/types'
import { REPLAY_SPEED, linesAt, suggestionAfter } from '../lib/replay'
import { noteSuggestion } from '../lib/mockstate'

/**
 * Replays a dataset case. A live call starts at 00:00 and reveals transcript
 * lines at their own timestamps; suggestions come from the fixture's timed
 * list. Calls that are not live show their final state straight away.
 * No number is changed here.
 */
export function useReplay(call: Call) {
  const live = call.status === 'live'
  const end = call.transcript.at(-1)?.at ?? 0
  const [clock, setClock] = React.useState(live ? 0 : end)

  React.useEffect(() => {
    if (!live) return
    const started = performance.now()
    const id = window.setInterval(() => {
      const next = Math.min(end, ((performance.now() - started) / 1000) * REPLAY_SPEED)
      setClock(next)
      if (next >= end) window.clearInterval(id)
    }, 250)
    return () => window.clearInterval(id)
  }, [live, end])

  const lines = React.useMemo(() => linesAt(call.transcript, clock), [call.transcript, clock])
  const suggestion = React.useMemo(() => suggestionAfter(call, lines.length), [call, lines.length])

  // Tell the mock backend what the replay has emitted, so the queue stays in step.
  React.useEffect(() => {
    if (suggestion) noteSuggestion(call.id, suggestion)
  }, [call.id, suggestion])

  return { clock, lines, suggestion, live }
}
