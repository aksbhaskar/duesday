import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { PaperCalendar, type CalendarHandle } from '../calendar/PaperCalendar'
import { chargesForMonth, DEMO_DATE, demoLedger, type Charge, type Ledger } from '../core'
import { Agenda, type Sort } from './Agenda'
import { Balance } from './Balance'
import { StatusBar, Symbol } from './Controls'
import { statement } from './format'
import { useLibrary, useToday } from './library'
import { demoMonth, nextMonth, timeline, useReplay } from './replay'
import { Stage } from './Stage'
import { Panels, type Panel } from './Panels'

const demo = demoLedger()
const original = statement(chargesForMonth(demo, demoMonth, DEMO_DATE), demoMonth, DEMO_DATE)

export function App() {
  const { data, warning, update, conflict, clearConflict } = useLibrary()
  const systemDate = useToday()
  const [selected, setSelected] = useState<string>()
  const [sort, setSort] = useState<Sort>('By date')
  const [stack, setStack] = useState<Panel[]>([])
  const calendar = useRef<CalendarHandle>(null)
  const complete = useCallback(() => {
    if (data.active === 'sample') setSelected(nextMonth)
  }, [data.active])
  const replay = useReplay(complete)
  const shot = replay.frame == null ? null : timeline(replay.frame)
  const sample = !!shot || data.active === 'sample'
  const today = sample ? DEMO_DATE : systemDate
  const month = shot?.month ?? selected ?? today.slice(0, 7)
  const ledger = shot ? demo : data[data.active]
  const charges = useMemo(() => chargesForMonth(ledger, month, today), [ledger, month, today])
  const events = useCallback(
    (date: string) =>
      chargesForMonth(ledger, date, today).map((c) => ({
        name: c.subscription.name,
        icon: c.subscription.icon,
        paid: c.paid,
        date: c.date,
      })),
    [ledger, today],
  )

  const returnTo = useRef<HTMLElement | null>(null)
  function open(panel: Panel) {
    clearConflict()
    if (!stack.length && document.activeElement instanceof HTMLElement)
      returnTo.current = document.activeElement
    setStack((s) => [...s, panel])
  }
  const close = () => {
    clearConflict()
    setStack([])
  }
  const openCharge = (charge: Charge) =>
    open({ view: 'detail', item: charge.subscription, date: charge.date })
  function addDate(date: string) {
    const entries = charges.filter((c) => c.date === date)
    if (entries.length === 1) openCharge(entries[0])
    else if (entries.length) open({ view: 'day', date })
    else open({ view: 'edit', date })
  }

  const addOn = month === today.slice(0, 7) ? today : month + '-01'
  const play = () => {
    close()
    replay.play()
  }
  const block = stack.length > 0
  useLayoutEffect(() => {
    if (block || shot || !returnTo.current) return
    const target = returnTo.current.isConnected
      ? returnTo.current
      : document.querySelector<HTMLButtonElement>('.leaf-title')
    target?.focus({ preventScroll: true })
    returnTo.current = null
  }, [block, !!shot])
  useEffect(() => {
    if (block) return
    function key(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey || (e.shiftKey && e.key !== '?') || e.defaultPrevented)
        return
      if (shot) {
        if (e.key === 'Escape' || e.key === ' ') {
          e.preventDefault()
          replay.stop()
        }
        return
      }
      switch (e.key.toLowerCase()) {
        case 'arrowleft':
        case 'pageup':
          calendar.current?.step(-1)
          break
        case 'arrowright':
        case 'pagedown':
          calendar.current?.step(1)
          break
        case 't':
          calendar.current?.goTo(today.slice(0, 7))
          break
        case 'n':
          open({ view: 'edit', date: addOn })
          break
        case 'r':
          play()
          break
        case '?':
          open({ view: 'help' })
          break
        default:
          return
      }
      e.preventDefault()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [block, !!shot, today, addOn])

  function save(changes: Ledger, next?: string) {
    update({ [data.active]: changes }, () => {
      if (next) setSelected(next)
      close()
    })
  }

  return (
    <Stage zoom={shot?.zoom} onStop={replay.stop}>
      <div className="screen" inert={block || !!shot}>
        <StatusBar />
        <header className="top-bar">
          <button
            className="icon-button"
            aria-label="Manage subscriptions"
            onClick={() => open({ view: 'library' })}
          >
            <Symbol name="back" size={24} />
          </button>
          <h1>Subscriptions</h1>
          <button
            className="icon-button"
            aria-label="About Duesday"
            onClick={() => open({ view: 'help' })}
          >
            <Symbol name="info" size={23.5} />
          </button>
        </header>
        <Balance
          value={statement(charges, month, today)}
          currency={ledger.currency}
          replay={shot ? { from: original, progress: shot.roll } : undefined}
          onClick={() => open({ view: 'summary' })}
        />
        <div className="calendar-area">
          <PaperCalendar
            ref={calendar}
            key={shot ? 'film' : data.active}
            month={month}
            today={today}
            firstDay={shot ? 1 : data.firstDay}
            events={events}
            onMonthChange={setSelected}
            onDate={addDate}
            onChooseMonth={() => open({ view: 'picker' })}
            preview={shot?.page}
            pressed={shot?.press}
            highlights={shot?.highlights}
          />
        </div>
        <Agenda
          month={month}
          today={today}
          currency={ledger.currency}
          charges={charges}
          sort={shot ? 'By date' : sort}
          onSort={setSort}
          scroll={shot?.scroll}
          onReveal={(date) => calendar.current?.lift(date)}
          onCharge={openCharge}
          onAdd={() => open({ view: 'edit', date: addOn })}
          showAdd={!sample}
        />
        <div className="home-indicator" aria-hidden />
        {warning && !shot && (
          <div role="alert" className="unsaved">
            {warning}
          </div>
        )}
      </div>
      {block && (
        <Panels
          stack={stack}
          conflict={conflict}
          data={data}
          today={today}
          month={month}
          charges={charges}
          addOn={addOn}
          open={open}
          close={close}
          back={() => {
            clearConflict()
            setStack((s) => s.slice(0, -1))
          }}
          save={save}
          goTo={(to) => {
            close()
            calendar.current?.goTo(to)
          }}
          update={update}
          switchBook={(active) => {
            update({ active }, () => {
              close()
              setSelected(undefined)
              setSort('By date')
            })
          }}
          play={play}
        />
      )}
    </Stage>
  )
}
