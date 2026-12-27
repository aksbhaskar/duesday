import { describe, it, expect } from 'vitest'
import { timeline, frames, demoMonth, nextMonth } from '../src/app/replay'

describe('the replay', () => {
  it('keeps the shot stable at rest', () => {
    expect(timeline(0)).toEqual(timeline(24))
    expect(timeline(0)).toMatchObject({ month: demoMonth, scroll: 0, zoom: 0, roll: 0 })
    expect(timeline(299)).toEqual(timeline(268))
    expect(timeline(299)).toMatchObject({ month: nextMonth, scroll: 1, zoom: 0, roll: 1 })
  })

  it('passes through the binding before the numbers roll', () => {
    expect(timeline(75).press).toBe(1)
    expect(timeline(79).page).toEqual({ to: nextMonth, progress: 0 })
    expect(timeline(102.5).page?.progress).toBe(0.5)
    expect(timeline(126).page).toBeUndefined()
    expect(timeline(126).month).toBe(nextMonth)
    expect(timeline(135).roll).toBeCloseTo(12 / 27)
    expect(timeline(150).roll).toBe(1)
    expect(timeline(235).highlights).toMatchObject({ '2027-01-24': 1 })
    expect(timeline(247).highlights).toMatchObject({ '2027-01-28': 1 })
  })

  it('stays within the physical range even at 120 Hz', () => {
    let previous = timeline(0)
    for (let f = 0; f < frames; f += 0.5) {
      const shot = timeline(f)
      const tracks = [shot.zoom, shot.press, shot.roll, shot.scroll, shot.page?.progress ?? 0]
      expect(tracks.every((v) => v >= 0 && v <= 1)).toBe(true)
      expect(shot.scroll).toBeGreaterThanOrEqual(previous.scroll)
      expect(shot.roll).toBeGreaterThanOrEqual(previous.roll)
      previous = shot
    }
  })
})
