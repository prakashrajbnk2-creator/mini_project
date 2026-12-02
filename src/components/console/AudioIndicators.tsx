import { levelWord, meterPercent } from '../../lib/audiohealth'
import type { AudioLeg } from '../../lib/live'

const LEG_LABEL: Record<AudioLeg, string> = { caller: 'Caller', dispatcher: 'Dispatcher' }

/** One indicator: a name, a level word and a meter. The word carries the meaning; the bar is extra. */
function Indicator({ leg, dbfs }: { leg: AudioLeg; dbfs: number | null | undefined }) {
  const word = levelWord(dbfs)
  const bad = word === 'No signal' || word === 'Silent' || word === 'Too loud'
  return (
    <div data-testid={`audio-${leg}`} className="min-w-0 flex-1">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">{LEG_LABEL[leg]}</span>
        <span className={bad ? 'text-[12px] font-medium text-warn' : 'text-[12px] font-medium text-text'}>{word}</span>
      </div>
      <div
        role="meter"
        aria-label={`${LEG_LABEL[leg]} audio level`}
        aria-valuemin={-60}
        aria-valuemax={0}
        aria-valuenow={dbfs === null || dbfs === undefined ? -60 : Math.round(Math.max(-60, Math.min(0, dbfs)))}
        aria-valuetext={word}
        className="mt-1 h-2 overflow-hidden rounded-full bg-surface-2"
      >
        <div className="h-full rounded-full bg-accent transition-[width] duration-100" style={{ width: `${meterPercent(dbfs)}%` }} />
      </div>
    </div>
  )
}

export function AudioIndicators({ caller, dispatcher }: { caller: number | null | undefined; dispatcher: number | null | undefined }) {
  return (
    <div className="flex gap-4" role="group" aria-label="Audio levels">
      <Indicator leg="caller" dbfs={caller} />
      <Indicator leg="dispatcher" dbfs={dispatcher} />
    </div>
  )
}
