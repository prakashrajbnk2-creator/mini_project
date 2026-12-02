import { describe, expect, it } from 'vitest'
import { applyHealth, audioSettingsVisible, failuresFor, levelWord, meterPercent, NO_HEALTH } from './audiohealth'

describe('level word and meter', () => {
  it('maps dBFS to a word and says No signal when there is none', () => {
    expect(levelWord(null)).toBe('No signal')
    expect(levelWord(undefined)).toBe('No signal')
    expect(levelWord(-70)).toBe('Silent')
    expect(levelWord(-40)).toBe('Low')
    expect(levelWord(-20)).toBe('Good')
    expect(levelWord(-2)).toBe('Too loud')
  })
  it('keeps the meter inside 0 to 100', () => {
    expect(meterPercent(-100)).toBe(0)
    expect(meterPercent(10)).toBe(100)
    expect(meterPercent(-30)).toBe(50)
    expect(meterPercent(null)).toBe(0)
  })
})

describe('audio settings disclosure', () => {
  it('shows in test mode and for two_device and bridge only', () => {
    expect(audioSettingsVisible('test', undefined)).toBe(true)
    expect(audioSettingsVisible('live', 'two_device')).toBe(true)
    expect(audioSettingsVisible('assist', 'bridge')).toBe(true)
    expect(audioSettingsVisible('live', 'sip')).toBe(false)
    expect(audioSettingsVisible('assist', undefined)).toBe(false)
    expect(audioSettingsVisible('shadow', 'sip')).toBe(false)
  })
})

describe('failure lines', () => {
  it('says nothing when nothing is wrong', () => {
    expect(failuresFor(NO_HEALTH, true)).toEqual([])
  })
  it('lists each active failure once, most serious first, one line each', () => {
    const all = { audio_lost: true, reconnecting: true, asr_lagging: true, assistant_unavailable: true }
    const out = failuresFor(all, true)
    expect(out.map((f) => f.id)).toEqual(['audio_lost', 'reconnecting', 'asr_lagging', 'assistant_unavailable'])
    for (const f of out) expect(f.text).not.toContain('\n')
    expect(out.filter((f) => f.action)).toHaveLength(1)
  })
  it('offers the audio settings action only when the settings exist', () => {
    expect(failuresFor({ ...NO_HEALTH, audio_lost: true }, false)[0].action).toBeUndefined()
    expect(failuresFor({ ...NO_HEALTH, audio_lost: true }, true)[0].action).toBe('open_audio_settings')
  })
  it('names the failures the way the spec does and never says a control is off', () => {
    const text = failuresFor({ audio_lost: true, reconnecting: true, asr_lagging: true, assistant_unavailable: true }, true)
      .map((f) => f.text)
      .join(' ')
    for (const w of ['Audio lost', 'Reconnecting', 'Transcription behind', 'Assistant unavailable']) expect(text).toContain(w)
    expect(text.toLowerCase()).not.toMatch(/disabled|locked|cannot dispatch/)
  })
  it('applyHealth returns the same object when nothing changes', () => {
    expect(applyHealth(NO_HEALTH, 'audio_lost', false)).toBe(NO_HEALTH)
    expect(applyHealth(NO_HEALTH, 'audio_lost', true).audio_lost).toBe(true)
  })
})
