import { useState, type ReactNode } from 'react'
import { formatMoney, type Charge, type Ledger, type Subscription } from '../core'
import type { Book, Library, Update } from './library'
import { Symbol, Tile, type SymbolName } from './Controls'
import { Sheet } from './Sheet'
import { Editor, periods } from './Editor'
import { Details, ChargeList } from './Details'
import { Picker, Summary } from './Month'
import { Preferences, Transfer } from './Settings'
import { writtenDate } from './format'
import { monthName } from '../calendar/layout'

export type Panel =
  | { view: 'library' | 'help' | 'summary' | 'picker' | 'settings' | 'transfer' | 'all' }
  | { view: 'day'; date: string }
  | { view: 'detail'; item: Subscription; date?: string }
  | { view: 'edit'; date: string; item?: Subscription }

type Props = {
  data: Library
  month: string
  today: string
  addOn: string
  stack: Panel[]
  charges: Charge[]
  close: () => void
  back: () => void
  open: (panel: Panel) => void
  goTo: (month: string) => void
  save: (changes: Ledger, next?: string) => void
  update: Update
  conflict: boolean
  switchBook: (active: Book) => void
  play: () => void
}

function LinkRow({
  icon,
  children,
  onClick,
  hint,
}: {
  icon: SymbolName
  children: ReactNode
  onClick: () => void
  hint?: string
}) {
  return (
    <button type="button" className="link-row" onClick={onClick}>
      <Symbol name={icon} size={20} />
      <span>{children}</span>
      {hint && <small>{hint}</small>}
      <Symbol name="next" size={16} />
    </button>
  )
}

function Directory({
  ledger,
  addOn,
  open,
}: {
  ledger: Ledger
  addOn: string
  open: (panel: Panel) => void
}) {
  const [query, setQuery] = useState('')
  const filtered = ledger.subscriptions.filter((item) =>
    item.name.toLocaleLowerCase().includes(query.toLocaleLowerCase().trim()),
  )
  return (
    <>
      {!!ledger.subscriptions.length && (
        <input
          className="search"
          type="search"
          aria-label="Find a subscription"
          placeholder="Find a subscription"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      )}
      {!ledger.subscriptions.length && (
        <p className="question">
          No subscriptions yet. Add your first renewal to see it on the calendar.
        </p>
      )}
      {!!ledger.subscriptions.length && !filtered.length && (
        <p className="note" role="status">
          No matching subscriptions.
        </p>
      )}
      <div className="group">
        {filtered.map((item) => (
          <button
            type="button"
            className="link-row"
            key={item.id}
            onClick={() => open({ view: 'detail', item })}
          >
            <Tile item={item} size={34} />
            <span>
              {item.name}
              <small>{periods[item.cadence]}</small>
            </span>
            <b>{formatMoney(item.cents, ledger.currency)}</b>
            <Symbol name="next" size={15} />
          </button>
        ))}
      </div>
      <button className="primary" onClick={() => open({ view: 'edit', date: addOn })}>
        <Symbol name="add" size={19} />
        Add subscription
      </button>
    </>
  )
}

export function Panels(props: Props) {
  const {
    data,
    stack,
    open,
    back,
    close,
    play,
    switchBook,
    addOn,
    charges,
    month,
    today,
    save,
    goTo,
  } = props
  const panel = stack.at(-1)!
  const sample = data.active === 'sample'
  const ledger = data[data.active]
  const [dirty, setDirty] = useState(false)
  const [discard, setDiscard] = useState<'back' | 'close'>()
  function changed(item?: Subscription) {
    if (!item) return false
    const updated = ledger.subscriptions.find((s) => s.id === item.id)
    if (!updated) return true
    const keys = Object.keys({ ...updated, ...item }) as Array<keyof Subscription>
    return keys.some((key) => item[key] !== updated[key])
  }
  const select = (charge: Charge) =>
    open({ view: 'detail', item: charge.subscription, date: charge.date })
  const switchCalendar = () => switchBook(sample ? 'personal' : 'sample')
  const switchLabel = sample ? 'Open my calendar' : 'Open sample calendar'
  let heading = ''
  let content: ReactNode
  switch (panel.view) {
    case 'edit':
      heading = discard ? 'Discard changes?' : panel.item ? 'Edit subscription' : 'New subscription'
      content = (
        <>
          <div hidden={!!discard}>
            <Editor
              ledger={ledger}
              today={today}
              item={panel.item}
              date={panel.date}
              save={save}
              onDirty={setDirty}
              stale={changed(panel.item)}
            />
          </div>
          {discard && (
            <>
              <p className="question">You have unsaved changes to this subscription.</p>
              <button className="primary" onClick={() => setDiscard(undefined)}>
                Keep editing
              </button>
              <button
                className="text-action destructive"
                onClick={() => {
                  setDirty(false)
                  setDiscard(undefined)
                  if (discard === 'back') back()
                  else close()
                }}
              >
                Discard changes
              </button>
            </>
          )}
        </>
      )
      break
    case 'detail':
      heading = 'Subscription'
      content = changed(panel.item) ? (
        <p role="alert" className="question">
          This subscription changed in another tab. Reopen it to see the latest details.
        </p>
      ) : (
        <Details
          ledger={ledger}
          item={panel.item}
          date={panel.date}
          today={today}
          save={save}
          edit={() => open({ view: 'edit', date: panel.item.start, item: panel.item })}
          add={() => open({ view: 'edit', date: panel.date ?? addOn })}
        />
      )
      break
    case 'day':
      heading = writtenDate(panel.date)
      content = (
        <>
          <ChargeList
            charges={charges.filter((c) => c.date === panel.date)}
            currency={ledger.currency}
            select={select}
          />
          <button className="primary" onClick={() => open({ view: 'edit', date: panel.date })}>
            Add another on this day
          </button>
        </>
      )
      break
    case 'picker':
      heading = 'Jump to month'
      content = <Picker month={month} today={today} goTo={goTo} />
      break
    case 'summary':
      heading = monthName(month) + ' ' + month.slice(0, 4)
      content = (
        <Summary
          ledger={ledger}
          charges={charges}
          month={month}
          today={today}
          goTo={goTo}
          select={select}
        />
      )
      break
    case 'settings':
      heading = 'Preferences'
      content = <Preferences data={data} update={props.update} close={close} />
      break
    case 'transfer':
      heading = 'Export & backup'
      content = <Transfer data={data} today={today} update={props.update} close={close} />
      break
    case 'all':
      heading = 'All subscriptions'
      content = <Directory ledger={ledger} open={open} addOn={addOn} />
      break
    case 'library':
      heading = 'Manage subscriptions'
      content = (
        <>
          <div className="book-info">
            <h3>{sample ? 'Sample calendar' : 'My calendar'}</h3>
            <p>
              {sample
                ? 'The sample starts on December 17, 2026. Your own calendar uses today’s date.'
                : 'Your subscriptions are saved in this browser. Make a backup before clearing site data.'}
            </p>
            <button className="plain-link" onClick={switchCalendar}>
              {switchLabel}
              <Symbol name="next" size={15} />
            </button>
          </div>
          <div className="group">
            <LinkRow
              icon="list"
              onClick={() => open({ view: 'all' })}
              hint={String(ledger.subscriptions.length)}
            >
              All subscriptions
            </LinkRow>
            <LinkRow icon="calendar" onClick={() => open({ view: 'picker' })}>
              Jump to month
            </LinkRow>
            <LinkRow icon="edit" onClick={() => open({ view: 'settings' })}>
              Preferences
            </LinkRow>
            <LinkRow icon="download" onClick={() => open({ view: 'transfer' })}>
              Export &amp; backup
            </LinkRow>
          </div>
          <button className="primary" onClick={() => open({ view: 'edit', date: addOn })}>
            <Symbol name="add" size={19} />
            Add subscription
          </button>
        </>
      )
      break
    case 'help':
      heading = 'About Duesday'
      content = (
        <>
          <div className="book-info">
            <h3>{sample ? 'You’re in the sample calendar' : 'Your personal calendar'}</h3>
            <p>
              {sample
                ? 'The demo uses six example subscriptions and a fixed date. Switch to your own calendar to start fresh.'
                : 'This calendar stays on this device. Duesday never connects to a payment provider.'}
            </p>
            <button className="plain-link" onClick={switchCalendar}>
              {switchLabel}
              <Symbol name="next" size={15} />
            </button>
          </div>
          <div className="guide">
            <p>
              <strong>Turn the page</strong> by dragging up or left. Go back by dragging down or
              right. Use the arrows or tap the month to jump.
            </p>
            <p>
              <strong>Tap a day</strong> to add a subscription or review a renewal. A check marks
              payments before today and any you’ve marked paid.
            </p>
            <p>
              <strong>Tap the amount</strong> for the month’s breakdown. The back arrow opens all
              subscriptions, settings and exports.
            </p>
          </div>
          <div className="group">
            <LinkRow icon="play" onClick={play} hint="5s">
              Replay interaction
            </LinkRow>
            <LinkRow icon="add" onClick={() => open({ view: 'edit', date: addOn })}>
              Add subscription
            </LinkRow>
          </div>
          <p className="note">Duesday is open source under the MIT License.</p>
        </>
      )
      break
  }
  function dismiss(action: 'back' | 'close') {
    if (discard) return setDiscard(undefined)
    if (panel.view === 'edit' && dirty) return setDiscard(action)
    if (action === 'back') back()
    else close()
  }
  return (
    <Sheet
      title={heading}
      onBack={stack.length > 1 ? () => dismiss('back') : undefined}
      onClose={() => dismiss('close')}
    >
      {content}
      {props.conflict && !discard && (
        <p className="error" role="alert">
          The calendar changed in another tab. Review the latest entries before saving again.
        </p>
      )}
    </Sheet>
  )
}
