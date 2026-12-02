import * as React from 'react'

/* Optional ring sound. Off by default. Two short tones made with the Web Audio API, so there is
   no audio file and no request. The on/off choice is the one preference stored in the browser
   besides the theme: it holds no call data. */

const KEY = 'ta-ring-sound'
let ctx: AudioContext | null = null
let timer: number | undefined
const listeners = new Set<() => void>()

export function ringSoundOn(): boolean {
  try {
    return localStorage.getItem(KEY) === 'on'
  } catch {
    return false
  }
}

/** Called from the menu click, which is the user gesture browsers need before they allow sound. */
export function setRingSound(on: boolean): void {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off')
  } catch {
    /* the choice lasts until reload */
  }
  if (on) {
    try {
      ctx ??= new AudioContext()
      void ctx.resume()
    } catch {
      /* no audio available */
    }
  }
  listeners.forEach((l) => l())
}

function tone(freq: number, at: number) {
  if (!ctx) return
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.frequency.value = freq
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(0.12, at + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.2)
  osc.connect(gain).connect(ctx.destination)
  osc.start(at)
  osc.stop(at + 0.22)
}

function beep() {
  if (!ctx) return
  const t = ctx.currentTime
  tone(880, t)
  tone(660, t + 0.25)
}

export function startRing(): void {
  stopRing()
  if (!ctx) return
  beep()
  timer = window.setInterval(beep, 2500)
}

export function stopRing(): void {
  if (timer !== undefined) window.clearInterval(timer)
  timer = undefined
}

export function useRingSound(): boolean {
  return React.useSyncExternalStore(
    (cb) => {
      listeners.add(cb)
      return () => listeners.delete(cb)
    },
    ringSoundOn,
    () => false,
  )
}
