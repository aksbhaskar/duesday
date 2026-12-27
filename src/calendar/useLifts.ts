import { useRef, useState, useEffect, useCallback } from 'react'
import { clamp, reducedMotion } from './useTurn'
import type { Lifts } from './print'

/** A sticker straightens as its entry appears, then settles back. */
export function liftAt(seconds: number) {
  const rise = clamp(seconds / 0.185)
  const fall = clamp((seconds - 0.215) / 0.3)
  return 0.5 * (Math.cos(fall * Math.PI) - Math.cos(rise * Math.PI))
}

export function useLifts() {
  const [lifts, setLifts] = useState<Lifts>({})
  const starts = useRef(new Map<string, number>())
  const id = useRef(0)
  useEffect(() => () => cancelAnimationFrame(id.current), [])
  const lift = useCallback((date: string) => {
    if (reducedMotion()) return
    const active = starts.current
    if (!active.has(date)) active.set(date, performance.now())
    if (id.current) return
    function draw(now: number) {
      const next: Lifts = {}
      for (const [key, start] of active) {
        const time = (now - start) / 1000
        if (time > 0.515) active.delete(key)
        else next[key] = liftAt(time)
      }
      setLifts(next)
      id.current = active.size ? requestAnimationFrame(draw) : 0
    }
    id.current = requestAnimationFrame(draw)
  }, [])
  return { lifts, lift }
}
