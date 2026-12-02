import * as React from 'react'
import { classifyNoise, type NoiseReading } from '../lib/live'

const WORKLET = `class P extends AudioWorkletProcessor{constructor(){super();this.b=[];this.n=0}process(i){const c=i[0][0];if(c){this.b.push(new Float32Array(c));this.n+=c.length;if(this.n>=2048){const m=new Float32Array(this.n);let o=0;for(const x of this.b){m.set(x,o);o+=x.length}this.b=[];this.n=0;this.port.postMessage(m,[m.buffer])}}return true}}registerProcessor('pcm',P)`

const TARGET = 16000

function toPcm16(input: Float32Array, rate: number): Int16Array {
  const ratio = rate / TARGET
  const out = new Int16Array(Math.floor(input.length / ratio))
  for (let i = 0; i < out.length; i++) {
    const a = Math.floor(i * ratio)
    const b = Math.min(input.length, Math.floor((i + 1) * ratio))
    let s = 0
    for (let j = a; j < b; j++) s += input[j]
    const v = Math.max(-1, Math.min(1, s / Math.max(1, b - a)))
    out[i] = v < 0 ? v * 0x8000 : v * 0x7fff
  }
  return out
}

const pct = (sorted: number[], p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))]

/**
 * Microphone or phone-audio capture. Echo cancellation, noise suppression and gain control are
 * switched off on purpose: the noise check needs the raw signal. Any input device works, including
 * a phone paired over Bluetooth (it appears as a hands-free input) or a line-in.
 */
export function useAudioCapture(onPcm: (frame: ArrayBuffer) => void) {
  const [devices, setDevices] = React.useState<MediaDeviceInfo[]>([])
  const [deviceId, setDeviceId] = React.useState('')
  const [running, setRunning] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [dbfs, setDbfs] = React.useState(-100)
  const [noise, setNoise] = React.useState<NoiseReading>({ snr_db: null, level: 0, channel: 'clean', source: 'browser' })
  const cleanup = React.useRef<() => void>(() => {})
  const sink = React.useRef(onPcm)
  sink.current = onPcm

  const refresh = React.useCallback(async () => {
    try {
      const all = await navigator.mediaDevices.enumerateDevices()
      setDevices(all.filter((d) => d.kind === 'audioinput'))
    } catch {
      /* listing is optional */
    }
  }, [])

  React.useEffect(() => {
    void refresh()
    navigator.mediaDevices?.addEventListener?.('devicechange', refresh)
    return () => navigator.mediaDevices?.removeEventListener?.('devicechange', refresh)
  }, [refresh])

  const start = React.useCallback(async () => {
    setError(null)
    if (!navigator.mediaDevices?.getUserMedia) {
      setError('Audio capture needs https or localhost. Open the console on localhost, or serve it over https.')
      return false
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: deviceId ? { exact: deviceId } : undefined,
          channelCount: 1,
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      })
      await refresh()
      const ctx = new AudioContext()
      const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }))
      await ctx.audioWorklet.addModule(url)
      URL.revokeObjectURL(url)
      const src = ctx.createMediaStreamSource(stream)
      const node = new AudioWorkletNode(ctx, 'pcm')
      const mute = ctx.createGain()
      mute.gain.value = 0 // keeps the graph running without playing the call back
      src.connect(node).connect(mute).connect(ctx.destination)

      const frames: number[] = []
      let tick = 0
      node.port.onmessage = (e: MessageEvent<Float32Array>) => {
        const f = e.data
        let sum = 0
        for (let i = 0; i < f.length; i++) sum += f[i] * f[i]
        const db = 20 * Math.log10(Math.sqrt(sum / f.length) || 1e-5)
        frames.push(db)
        if (frames.length > 120) frames.shift()
        if (++tick % 4 === 0) {
          setDbfs(db)
          if (frames.length >= 40) {
            const s = [...frames].sort((a, b) => a - b)
            // Speech level (90th percentile) over noise floor (10th percentile).
            const snr = Math.max(0, pct(s, 0.9) - pct(s, 0.1))
            setNoise({ snr_db: Math.round(snr * 10) / 10, ...classifyNoise(snr), source: 'browser' })
          }
        }
        sink.current(toPcm16(f, ctx.sampleRate).buffer as ArrayBuffer)
      }
      cleanup.current = () => {
        node.port.onmessage = null
        stream.getTracks().forEach((t) => t.stop())
        void ctx.close()
      }
      setRunning(true)
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not open the audio input')
      return false
    }
  }, [deviceId, refresh])

  const stop = React.useCallback(() => {
    cleanup.current()
    cleanup.current = () => {}
    setRunning(false)
    setDbfs(-100)
  }, [])

  React.useEffect(() => () => cleanup.current(), [])

  return { devices, deviceId, setDeviceId, running, error, dbfs, noise, start, stop }
}
