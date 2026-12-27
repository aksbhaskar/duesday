import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { isMonth, shiftMonth } from '../core'
import { turnDuration } from '../paper'

export { turnDuration }
export type Turn = { to: string; progress: number }
type Drag = {
  id: number
  x: number
  y: number
  axis?: 'x' | 'y'
  lastTime: number
  last: number
  velocity: number
  move?: Turn
}

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
export const clamp = (n: number) => Math.min(1, Math.max(0, n))
// Keep a neighboring month available for the leading/trailing cells.
export const inRange = (month: string) => isMonth(month) && month >= '0001-02' && month <= '9999-11'

export function useTurn(month: string, onChange: (next: string) => void) {
  const [turn, setTurn] = useState<Turn | null>(null)
  const animation = useRef(0)
  const target = useRef<string | null>(null)
  const queued = useRef<string | null>(null)
  const gesture = useRef<Drag | null>(null)
  const suppressClick = useRef(false)
  const previousMonth = useRef(month)
  const change = useRef(onChange)
  useLayoutEffect(() => {
    change.current = onChange
  })

  // Our own commits release the animation before updating the parent. A
  // different controlled month arriving mid-turn supersedes the whole gesture.
  useLayoutEffect(() => {
    if (previousMonth.current === month) return
    previousMonth.current = month
    if (!animation.current && !gesture.current) return
    cancelAnimationFrame(animation.current)
    animation.current = 0
    target.current = null
    queued.current = null
    if (gesture.current) suppressClick.current = true
    gesture.current = null
    setTurn(null)
  }, [month])

  // A queued destination remains pending between the two animations, even
  // while React is committing the intermediate month.
  function isTurning() {
    return !!(animation.current || queued.current || gesture.current?.move)
  }

  function settle(to: string, from = 0, commit = true) {
    if (!inRange(to)) return
    if (animation.current) {
      queued.current = to === target.current ? null : to
      return
    }
    if (to === month) return
    const finish = () => {
      animation.current = 0
      target.current = null
      setTurn(null)
      if (commit) change.current(to)
    }
    if (reducedMotion() || (commit && from >= 1) || (!commit && from === 0)) {
      finish()
      return
    }
    target.current = commit ? to : month
    let elapsed = 0
    let last = performance.now()
    const tick = (now: number) => {
      // A second tap accelerates the sheet in flight. Its destination
      // stays fixed so the ink under the paper never changes mid-turn.
      elapsed += Math.max(0, now - last) * (queued.current ? 4 : 1)
      last = now
      const progress = commit
        ? from + elapsed / turnDuration
        : from * Math.pow(1 - clamp(elapsed / 260), 2)
      if ((commit && progress >= 1) || (!commit && progress <= 0)) return finish()
      setTurn({ to, progress })
      animation.current = requestAnimationFrame(tick)
    }
    animation.current = requestAnimationFrame(tick)
  }

  useLayoutEffect(() => {
    if (!turn && !animation.current && queued.current) {
      const to = queued.current
      queued.current = null
      settle(to)
    }
  })
  useEffect(() => () => cancelAnimationFrame(animation.current), [])

  function step(by: -1 | 1) {
    if (gesture.current?.move) return
    settle(shiftMonth(queued.current ?? target.current ?? month, by))
  }

  function endDrag(event: PointerEvent, cancel = false) {
    const drag = gesture.current
    if (!drag || drag.id !== event.pointerId) return
    gesture.current = null
    if (!drag.move) return
    const { to, progress } = drag.move
    const speed =
      (event.timeStamp - drag.lastTime < 100 ? drag.velocity : 0) * (to > month ? 1 : -1)
    settle(
      to,
      progress,
      !cancel && (progress > 0.3 || (progress > 0.045 && speed > 0.46)) && speed > -0.55,
    )
  }

  const handlers = {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      if (!e.isPrimary || e.button !== 0) return
      const el = e.target as HTMLElement
      const arrow = el.closest('[data-arrow]')
      // The same DOM cell may represent a different day by pointer-up.
      suppressClick.current = !!animation.current && !arrow
      if (animation.current || arrow) return
      el.setPointerCapture(e.pointerId)
      gesture.current = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        lastTime: e.timeStamp,
        last: 0,
        velocity: 0,
      }
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const drag = gesture.current
      if (!drag || e.pointerId !== drag.id) return
      const dx = drag.x - e.clientX
      const dy = drag.y - e.clientY
      if (!drag.axis) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return
        drag.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
        suppressClick.current = true
      }
      const length = drag.axis === 'x' ? dx : dy
      const to = shiftMonth(month, length > 0 ? 1 : -1)
      if (!inRange(to)) {
        // Crossing back over the starting point at a calendar limit must
        // discard the earlier, valid movement before release.
        drag.move = undefined
        drag.velocity = 0
        drag.last = length
        drag.lastTime = e.timeStamp
        setTurn(null)
        return
      }
      const size = e.currentTarget.getBoundingClientRect()
      const progress = clamp(
        (Math.abs(length) - 5) / ((drag.axis === 'x' ? size.width : size.height) * 0.78),
      )
      drag.velocity = (length - drag.last) / Math.max(1, e.timeStamp - drag.lastTime)
      drag.last = length
      drag.lastTime = e.timeStamp
      drag.move = { to, progress }
      if (!reducedMotion()) setTurn(drag.move)
    },
    onPointerUp: (e: PointerEvent) => endDrag(e),
    onPointerCancel: (e: PointerEvent) => endDrag(e, true),
    onLostPointerCapture: (e: PointerEvent) => endDrag(e, true),
    onClickCapture(e: React.MouseEvent<HTMLElement>) {
      if (
        (e.detail && suppressClick.current) ||
        (animation.current && !(e.target as Element).closest('[data-arrow]'))
      ) {
        e.stopPropagation()
        e.preventDefault()
      }
      suppressClick.current = false
    },
  }
  return { turn, step, settle, isTurning, handlers }
}
