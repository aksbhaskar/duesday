import { daysInMonth, isDate, pad } from './dates'

export const CADENCES = ['monthly', 'yearly', 'weekly', 'quarterly', 'once'] as const
export type Cadence = (typeof CADENCES)[number]

/** The first renewal anchors the schedule. All dates are local YYYY-MM-DD. */
export type Subscription = {
  id: string
  name: string
  icon: string
  cents: number
  start: string
  cadence: Cadence
  end?: string
  notes?: string
}

/** Paid keys use `subscriptionId@YYYY-MM-DD` so one renewal never pays the next. */
export type Ledger = { subscriptions: Subscription[]; paid: string[]; currency: string }
export type Charge = { key: string; date: string; subscription: Subscription; paid: boolean }

export const DEMO_DATE = '2026-12-17'

export function demoLedger(): Ledger {
  const items: [string, string, number, number][] = [
    ['notion', 'Notion', 1200, 2],
    ['google-one', 'Google One', 299, 6],
    ['spotify', 'Spotify', 1299, 18],
    ['figma', 'Figma', 1600, 21],
    ['dropbox', 'Dropbox', 1199, 24],
    ['netflix', 'Netflix', 1799, 28],
  ]
  return {
    currency: 'USD',
    paid: [],
    subscriptions: items.map(([id, name, cents, day]) => ({
      id,
      name,
      cents,
      icon: id,
      cadence: 'monthly',
      start: `2026-01-${pad(day)}`,
    })),
  }
}

const interval = { monthly: 1, quarterly: 3, yearly: 12 }
const monthIndex = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7))

// Derive every occurrence directly from the original billing day. A renewal
// on January 31 moves to February 28 or 29, then returns to March 31.
function dueDays({ start, cadence }: Subscription, month: string, last: number): number[] {
  const age = monthIndex(month) - monthIndex(start)
  if (age < 0) return []
  const anchor = Number(start.slice(8))
  if (cadence === 'once') return age === 0 ? [anchor] : []
  if (cadence !== 'weekly') return age % interval[cadence] === 0 ? [Math.min(anchor, last)] : []

  const offset = (new Date(start).getUTCDay() - new Date(month + '-01').getUTCDay() + 7) % 7
  const days = []
  for (let day = age === 0 ? anchor : 1 + offset; day <= last; day += 7) days.push(day)
  return days
}

/** End dates are inclusive. Earlier days are presumed paid, today is still due. */
export function chargesForMonth(ledger: Ledger, month: string, today: string): Charge[] {
  if (!isDate(today)) throw new RangeError('Invalid current date.')
  const last = daysInMonth(month)
  const paid = new Set(ledger.paid)
  const charges: Charge[] = []
  for (const subscription of ledger.subscriptions) {
    for (const day of dueDays(subscription, month, last)) {
      const date = `${month}-${pad(day)}`
      if (subscription.end && date > subscription.end) break
      const key = subscription.id + '@' + date
      charges.push({ key, date, subscription, paid: date < today || paid.has(key) })
    }
  }
  return charges.sort(
    (a, b) =>
      a.date.localeCompare(b.date) || a.subscription.name.localeCompare(b.subscription.name, 'en'),
  )
}

const currencies = new Set(Intl.supportedValuesOf('currency'))
const formatters = new Map<string, Intl.NumberFormat>()

function formatter(currency: unknown) {
  if (typeof currency !== 'string' || !currencies.has(currency)) return
  let result = formatters.get(currency)
  if (!result) {
    result = new Intl.NumberFormat('en-US', { style: 'currency', currency })
    if (result.resolvedOptions().maximumFractionDigits !== 2) return
    formatters.set(currency, result)
  }
  return result
}

/** Amounts in a ledger always use hundredths of a single currency. */
export function isCurrency(value: unknown): value is string {
  return formatter(value) !== undefined
}

export function formatMoney(cents: number, currency: string): string {
  if (!Number.isSafeInteger(cents)) throw new RangeError('Use a whole number of cents.')
  const format = formatter(currency)
  if (!format) throw new RangeError('Choose a currency with two decimal places.')
  return format.format(cents / 100)
}
