import { shiftDay, type Charge } from '../core'
import { monthName } from '../calendar/layout'

const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' })
const shortDate = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})
const longDate = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})

export function dateLine(date: string, today: string) {
  const day = new Date(date)
  const label =
    date === today ? 'Today' : date === shiftDay(today, 1) ? 'Tomorrow' : weekday.format(day)
  return label + ', ' + shortDate.format(day)
}

export function writtenDate(date: string) {
  return longDate.format(new Date(date))
}

export function total(charges: Charge[]) {
  return charges.reduce((sum, c) => sum + c.subscription.cents, 0)
}

export function statement(charges: Charge[], month: string, today: string) {
  const now = today.slice(0, 7)
  const past = month < now
  return {
    cents: total(past ? charges : charges.filter((c) => !c.paid)),
    caption:
      month === now ? 'Remaining this month' : (past ? 'Paid in ' : 'Due in ') + monthName(month),
    month,
  }
}

export type Statement = ReturnType<typeof statement>
