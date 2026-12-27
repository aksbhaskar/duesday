import { useEffect, useState } from 'react'
import { clamp, reducedMotion } from '../calendar/useTurn'
import { liftAt } from '../calendar/useLifts'
import { sample } from '../paper/geometry'

const resting = {}

// The five second shot is driven by time, independent of the display's
// refresh rate. Fixed positions also make it possible to inspect a single
// frame or render the sequence deterministically for the project README.
export const demoMonth = '2026-12'
export const nextMonth = '2027-01'
export const frames = 300

// Camera travel and list scroll in logical points on a 1080px stage.
// prettier-ignore
const camera=[
  [0,0],[25,0],[28,1],[31,5],[34,12.75],[37,23.4],[40,35],[45,55.6],
  [50,77.75],[52,86.9],[54,95.2],[56,101.8],[58,106.15],[60,108.35],[62.5,109],
  [155,109],[158,107.9],[161,103.8],[164,95.7],[168,80.45],[172,64.45],
  [177,45.55],[182,27.9],[185,17.9],[188,9.4],[190,5.1],[192,2.3],[194,.7],[197,0],[300,0],
]
const list = [
  [0, 0],
  [210, 0],
  [214, 3],
  [220, 17],
  [226, 37],
  [232, 59],
  [238, 78],
  [244, 92],
  [250, 99.5],
  [256, 102],
  [300, 102],
]
export function timeline(frame: number) {
  const zoom = sample(frame, camera)[0] / 109
  const press = clamp((frame - 69) / 3) * clamp((82 - frame) / 5)
  const turn = clamp((frame - 79) / 47)
  const roll = clamp((frame - 123) / 27)
  const scroll = sample(frame, list)[0] / 102
  return {
    zoom,
    press,
    roll,
    scroll,
    highlights:
      frame > 223 && frame < 268
        ? {
            '2027-01-24': liftAt((frame - 223) / 60),
            '2027-01-28': liftAt((frame - 235) / 60),
          }
        : resting,
    month: frame < 126 ? demoMonth : nextMonth,
    page: frame >= 79 && frame < 126 ? { to: nextMonth, progress: turn } : undefined,
  }
}

export function useReplay(done: () => void) {
  const [frame, setFrame] = useState<number | null>(() => {
    const query = new URLSearchParams(location.search)
    if (query.has('frame')) {
      const f = Number(query.get('frame'))
      if (Number.isFinite(f)) return Math.max(0, Math.min(frames - 1, f))
    }
    return query.has('replay') && !reducedMotion() ? 0 : null
  })
  const [playing, setPlaying] = useState(
    () => frame === 0 && !new URLSearchParams(location.search).has('frame'),
  )
  useEffect(() => {
    if (!playing) return
    let animation = 0
    let start: number | undefined
    function play(now: number) {
      start ??= now
      const f = (now - start) * 0.06
      if (f >= frames) {
        setPlaying(false)
        setFrame(null)
        done()
        return
      }
      setFrame(f)
      animation = requestAnimationFrame(play)
    }
    animation = requestAnimationFrame(play)
    return () => cancelAnimationFrame(animation)
  }, [playing, done])

  return {
    frame,
    play: () => {
      setFrame(0)
      setPlaying(true)
    },
    stop: () => {
      setFrame(null)
      setPlaying(false)
    },
  }
}
