import { useRef, useState, type ChangeEvent } from 'react'
import {
  calendarICS,
  demoLedger,
  isCurrency,
  parseLedger,
  serializeLedger,
  LIMITS,
  type Ledger,
} from '../core'
import { Symbol } from './Controls'
import type { Library, Update } from './library'

function download(text: string, contentType: string, name: string) {
  const anchor = document.createElement('a')
  const url = URL.createObjectURL(new Blob([text], { type: contentType + ';charset=utf-8' }))
  anchor.href = url
  anchor.download = name
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

type Props = {
  data: Library
  update: Update
  close: () => void
}

export function Preferences({ data, update, close }: Props) {
  const ledger = data[data.active]
  const [currency, setCurrency] = useState(ledger.currency)
  const [firstDay, setFirstDay] = useState(data.firstDay)
  const [reset, setReset] = useState<string>()
  const display = new Intl.DisplayNames(['en'], { type: 'currency' })
  function apply() {
    update(
      {
        firstDay,
        ...(currency === ledger.currency ? {} : { [data.active]: { ...ledger, currency } }),
      },
      close,
    )
  }
  if (reset && reset !== serializeLedger(ledger))
    return (
      <>
        <p role="alert" className="question">
          The sample changed in another tab. Review the latest entries before resetting.
        </p>
        <button className="secondary" onClick={close}>
          Return to calendar
        </button>
      </>
    )
  if (reset)
    return (
      <>
        <p className="question">
          Restore the six example subscriptions? This replaces changes in the sample calendar. Your
          personal calendar stays as it is.
        </p>
        <button
          type="button"
          className="danger primary"
          onClick={() => {
            update({ sample: demoLedger(), firstDay: 1 }, close)
          }}
        >
          Restore sample
        </button>
        <button type="button" className="secondary" onClick={() => setReset(undefined)}>
          Cancel
        </button>
      </>
    )
  return (
    <>
      <label>
        First day of the week
        <select value={firstDay} onChange={(e) => setFirstDay(e.target.value === '1' ? 1 : 0)}>
          <option value="1">Monday</option>
          <option value="0">Sunday</option>
        </select>
      </label>
      <label>
        Currency for {data.active === 'sample' ? 'the sample' : 'my calendar'}
        <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
          {Intl.supportedValuesOf('currency')
            .filter(isCurrency)
            .map((c) => (
              <option key={c} value={c}>
                {c} · {display.of(c)}
              </option>
            ))}
        </select>
      </label>
      <p className="note">
        {currency === ledger.currency
          ? 'Duesday supports currencies with two decimal places.'
          : 'This changes the currency label for every subscription. Prices stay the same.'}
      </p>
      <button type="button" className="primary" onClick={apply}>
        Save preferences
      </button>
      {data.active === 'sample' && (
        <button
          type="button"
          className="text-action"
          onClick={() => setReset(serializeLedger(ledger))}
        >
          Reset sample calendar
        </button>
      )}
    </>
  )
}

export function Transfer({ data, today, update, close }: Props & { today: string }) {
  const input = useRef<HTMLInputElement>(null)
  const [backup, setBackup] = useState<Ledger>()
  const original = useRef('')
  const [reminder, setReminder] = useState('1')
  const [error, setError] = useState('')
  const ledger = data[data.active]
  const title = data.active === 'sample' ? 'Sample calendar' : 'My calendar'
  const name = 'duesday-' + data.active + '-' + today

  async function load(e: ChangeEvent<HTMLInputElement>) {
    const file = e.currentTarget.files?.[0]
    e.currentTarget.value = ''
    if (!file) return
    setError('')
    try {
      if (file.size > LIMITS.backup * 4) throw new Error('This file is too large.')
      original.current = serializeLedger(ledger)
      setBackup(parseLedger(await file.text()))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not open the backup.')
    }
  }
  function calendar() {
    const contents = calendarICS(ledger, today, {
      reminderDays: reminder === '' ? undefined : Number(reminder),
    })
    if (!contents.includes('BEGIN:VEVENT')) {
      setError('There are no upcoming payments in the next 12 months.')
      return
    }
    setError('')
    download(contents, 'text/calendar', name + '.ics')
  }

  if (backup && original.current !== serializeLedger(ledger))
    return (
      <>
        <p className="question" role="alert">
          This calendar changed in another tab. Review the latest entries and choose the backup
          again.
        </p>
        <button type="button" className="secondary" onClick={() => setBackup(undefined)}>
          Return to backups
        </button>
      </>
    )
  if (backup)
    return (
      <>
        <p className="question">
          Replace all subscriptions in “{title}” with the {backup.subscriptions.length} from this
          file ({backup.currency})?
        </p>
        <p className="note">Download the current backup first if you want to keep a copy.</p>
        <button
          className="secondary"
          onClick={() => download(serializeLedger(ledger), 'application/json', name + '.json')}
        >
          Download current backup
        </button>
        <button
          className="primary danger"
          onClick={() => {
            update({ [data.active]: backup }, close)
          }}
        >
          Replace subscriptions
        </button>
        <button className="text-action" onClick={() => setBackup(undefined)}>
          Cancel
        </button>
      </>
    )

  return (
    <>
      <div className="book-info">
        <h3>{title}</h3>
        <p>
          Export the next 12 months of unpaid renewals as all-day events for your calendar app.
          Private notes stay here.
        </p>
      </div>
      <label>
        Calendar reminder
        <select value={reminder} onChange={(e) => setReminder(e.target.value)}>
          <option value="">None</option>
          <option value="0">On the day</option>
          <option value="1">1 day before</option>
          <option value="3">3 days before</option>
          <option value="7">1 week before</option>
        </select>
      </label>
      <button type="button" className="primary" onClick={calendar}>
        <Symbol name="download" size={19} />
        Export calendar (.ics)
      </button>
      <p className="note">
        This file is a snapshot. Your calendar app controls reminders after import.
      </p>
      <div className="group">
        <button
          type="button"
          className="link-row"
          onClick={() => download(serializeLedger(ledger), 'application/json', name + '.json')}
        >
          <Symbol name="download" />
          <span>Download backup (.json)</span>
        </button>
        <button type="button" className="link-row" onClick={() => input.current?.click()}>
          <Symbol name="upload" />
          <span>Restore from backup</span>
        </button>
        <input ref={input} hidden type="file" accept="application/json,.json" onChange={load} />
      </div>
      <p className="note">
        Backups include prices, payment status and notes. Keep the file private.
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </>
  )
}
