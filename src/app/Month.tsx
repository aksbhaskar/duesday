import { useState } from 'react'
import { months, monthName } from '../calendar/layout'
import { inRange } from '../calendar/useTurn'
import { chargesForMonth, formatMoney, type Charge, type Ledger } from '../core'
import { Symbol } from './Controls'
import { ChargeList } from './Details'
import { total } from './format'

type Props = {
  month: string
  today: string
  goTo: (date: string) => void
}

const code = (year: number, index: number) =>
  String(year).padStart(4, '0') + '-' + String(index + 1).padStart(2, '0')

export function Picker({ month, today, goTo }: Props) {
  const [year, setYear] = useState(Number(month.slice(0, 4)))
  return (
    <>
      <div className="pick-year">
        <button
          className="icon-button"
          aria-label="Previous year"
          disabled={year <= 1}
          onClick={() => setYear(year - 1)}
        >
          <Symbol name="back" size={21} />
        </button>
        <strong aria-live="polite">{year}</strong>
        <button
          className="icon-button"
          aria-label="Next year"
          disabled={year >= 9999}
          onClick={() => setYear(year + 1)}
        >
          <Symbol name="next" size={21} />
        </button>
      </div>
      <div className="month-picker">
        {months.map((label, index) => {
          const date = code(year, index)
          return (
            <button
              key={date}
              type="button"
              aria-label={label + ' ' + year}
              disabled={!inRange(date)}
              aria-pressed={date === month}
              aria-current={date === today.slice(0, 7) ? 'date' : undefined}
              onClick={() => goTo(date)}
            >
              {label}
            </button>
          )
        })}
      </div>
      <button className="secondary" onClick={() => goTo(today.slice(0, 7))}>
        Go to today
      </button>
    </>
  )
}

export function Summary({
  ledger,
  charges,
  month,
  today,
  goTo,
  select,
}: Props & {
  ledger: Ledger
  charges: Charge[]
  select: (charge: Charge) => void
}) {
  const year = Number(month.slice(0, 4))
  const trend = months.map((label, index) => {
    const date = code(year, index)
    return { date, label, cents: total(chargesForMonth(ledger, date, today)) }
  })
  const largest = Math.max(...trend.map((t) => t.cents), 1)
  const yearTotal = trend.reduce((a, t) => a + t.cents, 0)
  const paid = total(charges.filter((c) => c.paid))
  const all = total(charges)
  const money = (cents: number) => formatMoney(cents, ledger.currency)
  return (
    <>
      <div className="chart">
        <h3>Scheduled in {year}</h3>
        <strong>{money(yearTotal)}</strong>
        <div className="months" aria-label={'Payments in ' + year}>
          {trend.map((t) => (
            <button
              key={t.date}
              aria-pressed={t.date === month}
              disabled={!inRange(t.date)}
              aria-label={t.label + ', ' + money(t.cents)}
              title={t.label + ' · ' + money(t.cents)}
              onClick={() => goTo(t.date)}
            >
              <span className="bar" style={{ height: Math.max(3, (t.cents / largest) * 82) }} />
              <span>{t.label[0]}</span>
            </button>
          ))}
        </div>
      </div>
      <dl className="attributes">
        <div>
          <dt>{monthName(month)} total</dt>
          <dd>{money(all)}</dd>
        </div>
        <div>
          <dt>Paid</dt>
          <dd>{money(paid)}</dd>
        </div>
        <div>
          <dt>Remaining</dt>
          <dd>{money(all - paid)}</dd>
        </div>
      </dl>
      {charges.length > 0 && (
        <ChargeList charges={charges} currency={ledger.currency} select={select} />
      )}
      <p className="note">
        Totals use the billing schedules on this device. Past payments count as paid automatically.
      </p>
    </>
  )
}
