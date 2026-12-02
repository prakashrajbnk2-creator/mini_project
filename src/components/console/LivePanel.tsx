import { AudioLines, Mic, Smartphone, Square } from 'lucide-react'
import type { LiveCall } from '../../hooks/useLiveCall'
import { NOISE_LABEL } from '../../lib/live'
import { cn } from '../../lib/cn'
import { Button } from '../ui/Button'
import { Card, CardHeader } from '../ui/Primitives'
import { AudioIndicators } from './AudioIndicators'

const LINK_TEXT = { idle: 'Not connected', connecting: 'Connecting…', open: 'Backend connected', error: 'Backend not reachable' } as const

/** Live audio controls: input, level, noise check, heard keywords, and why the suggestion was made. */
export function LivePanel({
  live,
  settingsVisible,
  settingsOpen,
  onSettingsOpenChange,
}: {
  live: LiveCall
  settingsVisible: boolean
  settingsOpen: boolean
  onSettingsOpenChange: (open: boolean) => void
}) {
  const { capture: c, noise } = live
  const noisy = noise.channel === 'noisy'
  return (
    <Card className="overflow-hidden">
      <CardHeader
        icon={<AudioLines />}
        title="Live audio"
        subtitle="Audio stays on this machine and the local backend."
        aside={<span className="text-[12px] text-soft">{LINK_TEXT[live.link]}</span>}
      />
      <div className="grid gap-4 px-5 pb-5 pt-1">
        <div className="flex flex-col gap-3">
          <AudioIndicators caller={live.levels.caller} dispatcher={live.levels.dispatcher} />
          <p className={cn('text-[13px] font-medium', noisy ? 'text-warn' : 'text-text')}>
            {NOISE_LABEL[noise.level]}
            <span data-num className="ml-2 font-mono text-[12px] font-normal text-soft">
              {noise.snr_db === null ? 'measuring…' : `${noise.snr_db} dB SNR · ${noise.source}`}
            </span>
          </p>
          {noisy ? <p className="text-[12px] text-soft">Noisy line: transcription errors are more likely. The assistant hands off sooner.</p> : null}
          {live.link === 'error' ? (
            <p role="alert" className="text-[12px] text-warn">
              The transcription backend is not running, so there is no transcript or suggestion yet.
            </p>
          ) : null}
          {settingsVisible ? (
            <details open={settingsOpen} onToggle={(e) => onSettingsOpenChange(e.currentTarget.open)} className="rounded-[8px] border border-border px-3 py-2">
              <summary className="cursor-pointer text-[12px] font-medium text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                Audio settings
              </summary>
              <div className="mt-3 flex flex-col gap-3">
                <label className="flex flex-col gap-1 text-[12px] font-medium text-soft">
                  Audio input (a phone paired by Bluetooth shows up here)
                  <select
                    value={c.deviceId}
                    disabled={c.running}
                    onChange={(e) => c.setDeviceId(e.target.value)}
                    className="h-9 rounded-[8px] border border-border bg-surface px-2 text-[13px] text-text"
                  >
                    <option value="">Default input</option>
                    {c.devices.map((d, i) => (
                      <option key={d.deviceId || i} value={d.deviceId}>
                        {d.label || `Input ${i + 1}`}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex items-center gap-2">
                  {live.active ? (
                    <Button variant="destructive" icon={<Square strokeWidth={1.5} />} onClick={live.stop}>
                      Stop listening
                    </Button>
                  ) : (
                    <Button variant="primary" icon={<Mic strokeWidth={1.5} />} onClick={() => void live.start()}>
                      Start listening
                    </Button>
                  )}
                  <span className="inline-flex items-center gap-1 text-[12px] text-soft">
                    <Smartphone aria-hidden className="size-3.5" strokeWidth={1.5} />
                    {live.sourceUp ? 'Phone bridge connected' : 'Or open /bridge on the phone'}
                  </span>
                </div>
                {c.error ? (
                  <p role="alert" className="text-[12px] text-warn">
                    {c.error}
                  </p>
                ) : null}
              </div>
            </details>
          ) : null}
        </div>
      </div>
    </Card>
  )
}
