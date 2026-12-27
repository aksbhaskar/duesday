import { useMemo, useLayoutEffect, useRef, useState, useImperativeHandle, type Ref } from 'react'
import { drawRings } from '../art'
import { shiftDay, shiftMonth } from '../core'
import { drawCurl } from '../paper'
import { cellWidth, layoutPage, monthName, type MonthSource, type Page } from './layout'
import { emphasize, printPage, type Lifts } from './print'
import { calendarReady, prepareCalendar } from './marks'
import { useLifts } from './useLifts'
import { inRange, useTurn, type Turn } from './useTurn'
import './calendar.css'

export type CalendarHandle = {
  step: (direction: 1 | -1) => void
  goTo: (month: string) => void
  lift: (date: string) => void
}

export type PaperCalendarProps = {
  ref?: Ref<CalendarHandle>
  /** The controlled calendar month (YYYY-MM). */
  month: string
  /** Day to highlight (YYYY-MM-DD). */
  today: string
  /** Return the stickers for the given month, including adjacent sheets during turns. */
  events: MonthSource
  /** 0 for Sunday or 1 for Monday. Defaults to Monday. */
  firstDay?: 0 | 1
  onMonthChange: (month: string) => void
  onDate: (date: string) => void
  onChooseMonth?: () => void
  /** Control a transition for external animation timelines or stills. */
  preview?: Turn
  pressed?: number
  highlights?: Lifts
}

function Artwork({
  page,
  other,
  progress,
  lifts,
}: {
  page: Page
  other: Page | null
  progress: number
  lifts: Lifts
}) {
  const base = useRef<HTMLCanvasElement>(null)
  const layer = useRef<HTMLCanvasElement>(null)
  const density = window.devicePixelRatio > 2 ? 3 : 2
  const current = useMemo(() => printPage(page, density), [page, density])
  const next = useMemo(() => (other ? printPage(other, density) : null), [other, density])

  // Going backwards returns the earlier sheet to the top of the stack.
  const reverse = !!other && other.month < page.month
  const flat = reverse ? current : (next ?? current)
  const moving = reverse ? next : current

  useLayoutEffect(() => {
    const ctx = base.current!.getContext('2d')!
    ctx.clearRect(0, 0, flat.width, flat.height)
    ctx.drawImage(flat, 0, 0)
    if (!next) emphasize(ctx, page, lifts)
  }, [flat, next, page, lifts])
  useLayoutEffect(() => {
    const ctx = layer.current!.getContext('2d')!
    if (next && moving) {
      drawCurl(ctx, moving, reverse ? 1 - progress : progress, drawRings)
      return
    }
    ctx.save()
    ctx.resetTransform()
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
    ctx.scale(density, density)
    ctx.translate(26, 220)
    drawRings(ctx)
    ctx.restore()
  }, [density, moving, next, progress, reverse])
  return (
    <>
      <canvas
        className="leaf-face"
        aria-hidden
        width={380 * density}
        height={340 * density}
        ref={base}
      />
      <canvas
        className="leaf-turn"
        aria-hidden
        width={432 * density}
        height={590 * density}
        ref={layer}
      />
    </>
  )
}

const dayLabel = new Intl.DateTimeFormat('en-US', { dateStyle: 'full', timeZone: 'UTC' })
const directions: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
}

function Dates({
  page,
  onSelect,
  goTo,
  isTurning,
}: {
  page: Page
  onSelect: (date: string) => void
  goTo: (month: string) => void
  isTurning: () => boolean
}) {
  const group = useRef<HTMLDivElement>(null)
  const [focus, setFocus] = useState('')
  const pending = useRef<{ date: string; select: boolean } | null>(null)
  const start = page.cells.find((c) => c.current)?.date ?? page.month + '-01'
  const tabStop = focus.startsWith(page.month) ? focus : start

  function focusDay(date: string) {
    group.current
      ?.querySelector<HTMLButtonElement>(`[data-day="${date}"]`)
      ?.focus({ preventScroll: true })
  }
  function navigate(date: string) {
    const to = date.slice(0, 7)
    if (!inRange(to)) return
    if (to !== page.month || isTurning()) {
      pending.current = { date, select: false }
      goTo(to)
    } else {
      focusDay(date)
    }
  }
  // Keep keyboard navigation on the requested day while the DOM still
  // represents the old page. Selection needs the new month's event data.
  useLayoutEffect(() => {
    const request = pending.current
    if (!request || isTurning()) return
    pending.current = null
    if (!request.date.startsWith(page.month)) return
    focusDay(request.date)
    if (request.select) onSelect(request.date)
  })

  return (
    <div
      ref={group}
      role="group"
      aria-label="Calendar dates"
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) pending.current = null
      }}
    >
      {page.cells.map(({ date, inMonth, current, day, events, x, y }, index) => {
        const summary = events.map((e) => e.name + (e.paid ? ', paid' : '')).join(', ')
        const label = dayLabel.format(new Date(date))
        return (
          <button
            key={index}
            type="button"
            className="leaf-day"
            data-day={date}
            aria-label={label + (summary ? ', ' + summary : '')}
            aria-current={current ? 'date' : undefined}
            tabIndex={tabStop === date ? 0 : -1}
            style={{
              left: (x / 380) * 100 + '%',
              top: (y / 340) * 100 + '%',
              width: (cellWidth / 380) * 100 + '%',
              height: (page.height / 340) * 100 + '%',
            }}
            onFocus={() => setFocus(date)}
            onKeyDown={(e) => {
              if ((e.key === 'Enter' || e.key === ' ') && pending.current) {
                e.preventDefault()
                e.stopPropagation()
                pending.current.select = true
                return
              }
              const from = pending.current?.date ?? date
              const column = (new Date(from).getUTCDay() + 7 - page.firstDay) % 7
              const delta =
                directions[e.key] ??
                (e.key === 'Home' ? -column : e.key === 'End' ? 6 - column : null)
              if (delta === null) return
              e.preventDefault()
              e.stopPropagation()
              navigate(shiftDay(from, delta))
            }}
            onClick={() => (inMonth ? onSelect(date) : goTo(date.slice(0, 7)))}
          >
            <span className="leaf-sr">{day}</span>
          </button>
        )
      })}
    </div>
  )
}

export function PaperCalendar({
  ref,
  month,
  today,
  events,
  firstDay = 1,
  onDate,
  onMonthChange,
  onChooseMonth,
  preview,
  pressed,
  highlights,
}: PaperCalendarProps) {
  const { turn, step, settle, isTurning, handlers } = useTurn(month, onMonthChange)
  const { lifts, lift } = useLifts()
  const [ready, setReady] = useState(calendarReady)
  useLayoutEffect(() => {
    if (ready) return
    let mounted = true
    void prepareCalendar().then(() => {
      if (mounted) setReady(true)
    })
    return () => {
      mounted = false
    }
  }, [ready])
  useImperativeHandle(ref, () => ({ step, goTo: settle, lift }))
  const { to, progress } = preview ?? turn ?? { to: null, progress: 0 }
  const page = useMemo(
    () => layoutPage(month, today, firstDay, events(month)),
    [month, today, firstDay, events],
  )
  const other = useMemo(
    () => (to ? layoutPage(to, today, firstDay, events(to)) : null),
    [to, today, firstDay, events],
  )
  const label = monthName(month) + ' ' + month.slice(0, 4)
  return (
    <section className="leaf" aria-label={label} aria-busy={!!to} {...handlers}>
      <div className="leaf-paper" aria-hidden />
      {ready && (
        <Artwork page={page} other={other} progress={progress} lifts={highlights ?? lifts} />
      )}
      <div className="leaf-controls">
        {onChooseMonth && (
          <button
            type="button"
            className="leaf-title"
            aria-label={'Choose month, ' + label}
            onClick={onChooseMonth}
          >
            <span className="leaf-sr">{label}</span>
          </button>
        )}
        {([-1, 1] as const).map((dir) => (
          <button
            type="button"
            key={dir}
            className="leaf-arrow"
            data-arrow={dir}
            disabled={!inRange(shiftMonth(month, dir))}
            aria-label={dir > 0 ? 'Next month' : 'Previous month'}
            onClick={() => step(dir)}
          >
            {dir > 0 && pressed != null && <span style={{ opacity: pressed }} />}
          </button>
        ))}
        <Dates page={page} onSelect={onDate} goTo={settle} isTurning={isTurning} />
      </div>
    </section>
  )
}
