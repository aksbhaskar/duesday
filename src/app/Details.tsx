import { useState } from 'react'
import { formatMoney, LIMITS, type Charge, type Ledger, type Subscription } from '../core'
import { Symbol, Tile } from './Controls'
import { periods } from './Editor'
import { writtenDate } from './format'

type Props = {
  ledger: Ledger
  item: Subscription
  date?: string
  today: string
  save: (changes: Ledger) => void
  edit: () => void
  add: () => void
}

export function Details({ ledger, item, date, today, save, edit, add }: Props) {
  const [removing, setRemoving] = useState(false)
  const [warning, setWarning] = useState('')
  const key = item.id + '@' + date
  const past = !!date && date < today
  const paid = past || ledger.paid.includes(key)
  const price = formatMoney(item.cents, ledger.currency)

  function markPayment() {
    const kept = ledger.paid.filter((id) => id.slice(-10) >= today)
    if (!paid && kept.length >= LIMITS.paid)
      return setWarning('This calendar has reached its limit for advance payments.')
    save({ ...ledger, paid: paid ? kept.filter((id) => id !== key) : [...kept, key] })
  }
  function remove() {
    save({
      ...ledger,
      subscriptions: ledger.subscriptions.filter((s) => s.id !== item.id),
      paid: ledger.paid.filter((id) => !id.startsWith(item.id + '@')),
    })
  }

  return (
    <>
      <div className="service">
        <Tile item={item} size={62} />
        <h3>{item.name}</h3>
        <p>
          {price} · {periods[item.cadence]}
        </p>
      </div>
      {removing ? (
        <>
          <p className="question" role="alert">
            Remove this subscription and all its payments from this calendar? Your service with{' '}
            {item.name} will stay active.
          </p>
          <button type="button" className="danger primary" onClick={remove}>
            Confirm removal
          </button>
          <button type="button" className="secondary" onClick={() => setRemoving(false)}>
            Keep subscription
          </button>
        </>
      ) : (
        <>
          <dl className="attributes">
            {date && (
              <div>
                <dt>{paid ? 'Paid' : 'Due'}</dt>
                <dd>{writtenDate(date)}</dd>
              </div>
            )}
            {(!date || item.start !== date) && (
              <div>
                <dt>{item.cadence === 'once' ? 'Payment' : 'First bill'}</dt>
                <dd>{writtenDate(item.start)}</dd>
              </div>
            )}
            {item.end && (
              <div>
                <dt>Ends</dt>
                <dd>{writtenDate(item.end)}</dd>
              </div>
            )}
            {item.notes && (
              <div className="notes">
                <dt>Notes</dt>
                <dd>{item.notes}</dd>
              </div>
            )}
          </dl>
          {past && <p className="note">Earlier dates are counted as paid automatically.</p>}
          {warning && (
            <p className="error" role="alert">
              {warning}
            </p>
          )}
          {date && !past && (
            <button className="primary" onClick={markPayment}>
              <Symbol name={paid ? 'reset' : 'check'} size={20} />
              {paid ? 'Mark as unpaid' : 'Mark as paid'}
            </button>
          )}
          <div className="two">
            <button className="secondary" onClick={edit}>
              <Symbol name="edit" size={18} />
              Edit
            </button>
            <button className="secondary destructive" onClick={() => setRemoving(true)}>
              Remove
            </button>
          </div>
          {date && (
            <button className="text-action" onClick={add}>
              Add another on this day
            </button>
          )}
        </>
      )}
    </>
  )
}

export function ChargeList({
  charges,
  currency,
  select,
}: {
  charges: Charge[]
  currency: string
  select: (charge: Charge) => void
}) {
  return (
    <div className="group">
      {charges.map((charge) => (
        <button key={charge.key} className="link-row" onClick={() => select(charge)}>
          <Tile item={charge.subscription} size={32} />
          <span>{charge.subscription.name}</span>
          {charge.paid && <small className="paid">Paid</small>}
          <b>{formatMoney(charge.subscription.cents, currency)}</b>
          <Symbol name="next" size={15} />
        </button>
      ))}
    </div>
  )
}
