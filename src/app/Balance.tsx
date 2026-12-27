import { useLayoutEffect, useRef, useState } from 'react'
import { clamp, reducedMotion } from '../calendar/useTurn'
import { formatMoney } from '../core'
import { Digits } from './Digits'
import type { Statement } from './format'

type Props = {
  value: Statement
  currency: string
  onClick: () => void
  replay?: { from: Statement; progress: number }
}

export function Balance({ value, currency, onClick, replay }: Props) {
  const last = useRef(value)
  const [roll, setRoll] = useState<{ from: Statement; progress: number } | null>(null)
  useLayoutEffect(() => {
    const from = last.current
    last.current = value
    if (
      replay ||
      reducedMotion() ||
      (from.cents === value.cents && from.caption === value.caption)
    ) {
      setRoll(null)
      return
    }
    const start = performance.now()
    let id = 0
    const tick = (now: number) => {
      const progress = clamp((now - start) / 450)
      setRoll(progress < 1 ? { from, progress } : null)
      if (progress < 1) id = requestAnimationFrame(tick)
    }
    tick(start)
    return () => cancelAnimationFrame(id)
  }, [value.month, value.cents, value.caption, !!replay])

  const { from, progress } = replay ?? roll ?? { from: value, progress: 1 }
  const to = formatMoney(value.cents, currency)
  const caption = from.caption === value.caption ? 1 : clamp((progress * 27 - 4) / 17)
  const direction =
    value.month === from.month
      ? value.cents >= from.cents
        ? 1
        : -1
      : value.month > from.month
        ? 1
        : -1
  return (
    <button
      type="button"
      className="balance"
      onClick={onClick}
      aria-label={'View breakdown, ' + to + ', ' + value.caption}
    >
      <span className="balance-amount" aria-hidden>
        <Digits
          from={formatMoney(from.cents, currency)}
          to={to}
          progress={progress}
          direction={direction}
        />
      </span>
      <span
        aria-hidden
        className="caption"
        style={{
          opacity: (1 + Math.cos(caption * 2 * Math.PI)) / 2,
          transform: `translateY(${-Math.sin(caption * 2 * Math.PI) * 2}px)`,
        }}
      >
        {caption < 0.5 ? from.caption : value.caption}
      </span>
      <span className="sr" aria-live="polite" aria-atomic="true">
        {to} {value.caption}
      </span>
    </button>
  )
}
