import { useEffect, useState } from 'react'
import { brands } from '../art'
import { colors } from '../calendar/marks'
import { inRange } from '../calendar/useTurn'
import {
  CADENCES,
  isDate,
  LIMITS,
  todayISO,
  type Ledger,
  type Subscription,
  type Cadence,
} from '../core'
import { reschedule } from '../core/reschedule'
import { Tile } from './Controls'
import { writtenDate } from './format'

export const periods: Record<Cadence, string> = {
  once: 'One time',
  weekly: 'Weekly',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  yearly: 'Yearly',
}

type Props = {
  ledger: Ledger
  item?: Subscription
  date: string
  today?: string
  save: (changes: Ledger, next?: string) => void
  onDirty: (changed: boolean) => void
  stale: boolean
}

export function Editor({ ledger, item, date, today = todayISO(), save, onDirty, stale }: Props) {
  const [name, setName] = useState(item?.name ?? '')
  const [icon, setIcon] = useState(item?.icon)
  const [amount, setAmount] = useState(item ? (item.cents / 100).toFixed(2) : '')
  const [start, setStart] = useState(item?.start ?? date)
  const [cadence, setCadence] = useState<Cadence>(item?.cadence ?? 'monthly')
  const [end, setEnd] = useState(item?.end ?? '')
  const [notes, setNotes] = useState(item?.notes ?? '')
  const [error, setError] = useState('')
  const [review, setReview] = useState<string[]>([])
  const chosen =
    icon ??
    Object.keys(brands).find((key) => brands[key].toLowerCase() === name.trim().toLowerCase()) ??
    'graphite'
  const dirty =
    name !== (item?.name ?? '') ||
    chosen !== (item?.icon ?? 'graphite') ||
    amount !== (item ? (item.cents / 100).toFixed(2) : '') ||
    start !== (item?.start ?? date) ||
    cadence !== (item?.cadence ?? 'monthly') ||
    end !== (item?.end ?? '') ||
    notes !== (item?.notes ?? '')
  useEffect(() => {
    onDirty(dirty)
  }, [dirty, onDirty])
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  function submit(confirmed?: string[]) {
    if (stale) return
    if (!item && ledger.subscriptions.length >= LIMITS.subscriptions) {
      return setError(
        `This calendar is full. Remove a subscription before adding another. The limit is ${LIMITS.subscriptions}.`,
      )
    }
    if (!name.trim()) return setError('Enter a subscription name.')
    const price = amount.trim().replace(',', '.')
    if (!/^(?:\d{1,6}(?:\.\d{0,2})?|\.\d{1,2})$/.test(price)) {
      return setError('Enter an amount between 0 and 999999.99 with up to two decimal places.')
    }
    if (!isDate(start) || !inRange(start.slice(0, 7)))
      return setError('Choose a valid billing date.')
    if (cadence !== 'once' && end && (!isDate(end) || end < start))
      return setError('The last date must be on or after the first bill.')
    const [whole, fraction = ''] = price.split('.')
    const saved: Subscription = {
      id:
        item?.id ??
        Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) =>
          n.toString(16).padStart(8, '0'),
        ).join(''),
      name: name.trim(),
      icon: chosen,
      cents: Number(whole) * 100 + Number(fraction.padEnd(2, '0')),
      start,
      cadence,
      ...(cadence !== 'once' && end ? { end } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
    }
    const subscriptions = item
      ? ledger.subscriptions.map((s) => (s.id === saved.id ? saved : s))
      : [...ledger.subscriptions, saved]
    try {
      // Recheck the latest ledger in case another tab marked a payment while
      // the confirmation was open. Only clear the dates the user reviewed.
      const { paid, obsolete } = reschedule(ledger, saved, today)
      if (obsolete.length && obsolete.join() !== confirmed?.join()) return setReview(obsolete)
      const month = start.slice(0, 7)
      save(
        { ...ledger, subscriptions, paid },
        month !== item?.start.slice(0, 7) ? month : undefined,
      )
    } catch (reason) {
      setReview([])
      setError(reason instanceof Error ? reason.message : 'Could not save this subscription.')
    }
  }
  if (review.length && !stale) {
    return (
      <>
        <p className="question" role="alert">
          {review.length === 1
            ? 'One paid renewal no longer matches this schedule.'
            : `${review.length} paid renewals no longer match this schedule.`}
        </p>
        <p className="note">
          {review.slice(0, 3).map(writtenDate).join(' · ')}
          {review.length > 3 && ` and ${review.length - 3} more`}
        </p>
        <button type="button" className="primary danger" onClick={() => submit(review)}>
          {review.length === 1 ? 'Clear paid mark and save' : 'Clear paid marks and save'}
        </button>
        <button type="button" className="secondary" autoFocus onClick={() => setReview([])}>
          Keep editing
        </button>
      </>
    )
  }
  return (
    <form
      className="editor"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
      noValidate
    >
      <div className="edit-name">
        <Tile item={{ name, icon: chosen }} size={52} />
        <label>
          Service name
          <input
            required
            name="name"
            maxLength={LIMITS.name}
            autoComplete="off"
            placeholder="e.g. Spotify"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
      </div>

      <fieldset>
        <legend>Icon</legend>
        <div className="icon-grid">
          {Object.entries(brands).map(([key, label]) => (
            <button
              key={key}
              type="button"
              title={label}
              aria-label={label}
              aria-pressed={key === chosen}
              onClick={() => {
                if (!name.trim() || name.trim() === brands[chosen]) setName(label)
                setIcon(key)
              }}
            >
              <Tile item={{ name: label, icon: key }} size={34} />
            </button>
          ))}
        </div>
        <div className="color-grid">
          {Object.entries(colors).map(([key, color]) => (
            <button
              key={key}
              type="button"
              aria-label={key + ' monogram'}
              aria-pressed={key === chosen}
              onClick={() => setIcon(key)}
            >
              <span style={{ background: color }}>{chosen === key ? '✓' : ''}</span>
            </button>
          ))}
          <small>Use initials</small>
        </div>
      </fieldset>

      <div className="two">
        <label>
          Price ({ledger.currency})
          <input
            required
            inputMode="decimal"
            name="price"
            autoComplete="off"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </label>
        <label>
          Repeats
          <select value={cadence} onChange={(e) => setCadence(e.currentTarget.value as Cadence)}>
            {CADENCES.map((c) => (
              <option key={c} value={c}>
                {periods[c]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className={cadence === 'once' ? '' : 'two'}>
        <label>
          {cadence === 'once' ? 'Payment date' : 'First bill'}
          <input
            type="date"
            name="start"
            min="0001-02-01"
            max="9999-11-30"
            required
            value={start}
            onChange={(e) => setStart(e.target.value)}
          />
        </label>
        {cadence !== 'once' && (
          <label>
            Ends <span>(optional)</span>
            <input
              type="date"
              name="end"
              min={start}
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </label>
        )}
      </div>
      <label>
        Notes <span>(optional)</span>
        <textarea
          rows={2}
          placeholder="Plan, renewal terms…"
          value={notes}
          maxLength={LIMITS.notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </label>
      {item && <p className="note">Changes apply to every occurrence of this subscription.</p>}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {stale && (
        <p className="error" role="alert">
          This subscription changed in another tab. Copy any edits you need and reopen the
          subscription.
        </p>
      )}
      <button type="submit" className="primary" disabled={stale}>
        {item ? 'Save changes' : 'Save subscription'}
      </button>
    </form>
  )
}
