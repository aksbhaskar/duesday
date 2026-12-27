import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { type Charge, formatMoney } from '../core'
import { reducedMotion } from '../calendar/useTurn'
import { Symbol, Tile } from './Controls'
import { dateLine } from './format'

const sorts = ['By date', 'By price', 'By name'] as const
export type Sort = (typeof sorts)[number]

function SortButton({ sort, onChange }: { sort: Sort; onChange: (value: Sort) => void }) {
  const [open, setOpen] = useState(false)
  const area = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open) return
    const dismiss = (event: Event) => {
      if (!area.current?.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [open])
  return (
    <div
      className="sort"
      ref={area}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && open) {
          e.stopPropagation()
          setOpen(false)
          toggle.current?.focus()
        }
      }}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false)
      }}
    >
      <button
        className="sort-button"
        type="button"
        ref={toggle}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {sort} <Symbol name="chevron" size={15} />
      </button>
      {open && (
        <div className="sort-options" role="group" aria-label="Sort subscriptions">
          {sorts.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={sort === value}
              onClick={() => {
                onChange(value)
                setOpen(false)
                toggle.current?.focus({ preventScroll: true })
              }}
            >
              {value}
              {sort === value && <Symbol name="check" size={18} />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

type Props = {
  month: string
  today: string
  currency: string
  charges: Charge[]
  sort: Sort
  onSort: (sort: Sort) => void
  onCharge: (charge: Charge) => void
  onAdd: () => void
  scroll?: number
  onReveal: (date: string) => void
  showAdd: boolean
}

export function Agenda({
  month,
  today,
  currency,
  charges,
  sort,
  onSort,
  onCharge,
  onAdd,
  scroll,
  showAdd,
  onReveal,
}: Props) {
  const list = useRef<HTMLDivElement>(null)
  const lastScroll = useRef(0)
  const previous = useRef(new Map<string, number>())
  const [edges, setEdges] = useState({ top: false, bottom: false })
  const past = month < today.slice(0, 7)
  const replay = scroll != null
  const rows = useMemo(() => {
    const entries = charges.filter((charge) => past || !charge.paid)
    if (sort === 'By name')
      entries.sort((a, b) => a.subscription.name.localeCompare(b.subscription.name, 'en'))
    if (sort === 'By price') entries.sort((a, b) => b.subscription.cents - a.subscription.cents)
    return entries
  }, [charges, sort, past])

  function measure() {
    const el = list.current
    if (!el) return
    const bottom = el.scrollHeight - el.scrollTop - el.clientHeight > 3
    const rowHeight = (el.firstElementChild as HTMLElement | null)?.offsetHeight || 1
    const rowsUp = el.scrollTop / rowHeight
    const partial = Math.abs(rowsUp - Math.round(rowsUp)) > 0.035
    const top = el.scrollTop > 3 && (bottom || partial)
    setEdges((last) => (last.top === top && last.bottom === bottom ? last : { top, bottom }))
  }
  function scrollList() {
    measure()
    const el = list.current!
    if (scroll != null || !rows.length) return
    const height = (el.firstElementChild as HTMLElement).offsetHeight
    const down = el.scrollTop > lastScroll.current
    const boundary = down ? el.clientHeight - height * 0.35 : height * 0.35
    const index = Math.floor((el.scrollTop + boundary) / height)
    const previousIndex = Math.floor((lastScroll.current + boundary) / height)
    if (index !== previousIndex && rows[index]) onReveal(rows[index].date)
    lastScroll.current = el.scrollTop
  }
  useLayoutEffect(() => {
    const el = list.current!
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  useLayoutEffect(() => {
    list.current!.scrollTop = 0
    lastScroll.current = 0
  }, [month, sort])
  useLayoutEffect(() => {
    const el = list.current!
    const positions = new Map<string, number>()
    const animations: Animation[] = []
    for (const child of el.querySelectorAll<HTMLElement>('[data-charge]')) {
      const key = child.dataset.charge!
      const top = child.offsetTop
      const old = previous.current.get(key)
      positions.set(key, top)
      if (!replay && old != null && old !== top && !reducedMotion()) {
        animations.push(
          child.animate([{ transform: `translateY(${old - top}px)` }, { transform: 'none' }], {
            duration: 330,
            easing: 'cubic-bezier(.22,.8,.26,1)',
          }),
        )
      }
    }
    previous.current = replay ? new Map() : positions
    measure()
    return () => animations.forEach((animation) => animation.cancel())
  }, [rows, replay])
  useLayoutEffect(() => {
    if (scroll != null) {
      const el = list.current!
      el.scrollTop = (el.scrollHeight - el.clientHeight) * scroll
      measure()
    }
  }, [scroll, month])

  return (
    <section className="agenda" aria-label={past ? 'Payment history' : 'Upcoming payments'}>
      <div className="agenda-heading">
        <h2>{past ? 'Paid' : 'Upcoming'}</h2>
        <div className="agenda-actions">
          {showAdd && (
            <button type="button" className="add" aria-label="Add subscription" onClick={onAdd}>
              <Symbol name="add" size={18} />
            </button>
          )}
          {rows.length > 0 && (
            <SortButton key={replay ? 'replay' : 'live'} sort={sort} onChange={onSort} />
          )}
        </div>
      </div>
      <div className="list-wrap" data-top={edges.top} data-bottom={edges.bottom}>
        <div ref={list} className="charges" onScroll={scrollList}>
          {rows.map((charge) => {
            const { subscription, date } = charge
            return (
              <button
                key={charge.key}
                data-charge={charge.key}
                type="button"
                className="charge"
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse' && scroll == null) onReveal(date)
                }}
                onFocus={(e) => {
                  if (e.target.matches(':focus-visible')) onReveal(date)
                }}
                onClick={() => onCharge(charge)}
              >
                <Tile item={subscription} />
                <span className="charge-details">
                  <span className="charge-name">{subscription.name}</span>
                  <span className="charge-date">{dateLine(date, today)}</span>
                </span>
                <span className="charge-price">{formatMoney(subscription.cents, currency)}</span>
              </button>
            )
          })}
          {rows.length === 0 && (
            <div className="no-charges">
              <p>{charges.length ? 'All paid for this month' : 'No renewals this month'}</p>
              <button type="button" onClick={onAdd}>
                Add a subscription
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
