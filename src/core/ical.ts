import { daysInMonth, isDate, pad, shiftDay, shiftMonth } from './dates'
import { chargesForMonth, formatMoney, type Ledger } from './ledger'

export type CalendarOptions = { months?: number; reminderDays?: number; now?: Date }

const escapeText = (text: string) => text.replace(/[\\;,]/g, '\\$&').replace(/\r\n?|\n/g, '\\n')

// RFC 5545 folds after at most 75 octets, counting the space at the start of
// each continuation. Iterate by code point to avoid splitting UTF-8 sequences.
function fold(line: string): string {
  let start = 0
  let index = 0
  let width = 0
  const parts = []
  for (const character of line) {
    const code = character.charCodeAt(0)
    const bytes = code < 128 ? 1 : code < 2048 ? 2 : character.length === 1 ? 3 : 4
    if (width + bytes > 75) {
      parts.push(line.slice(start, index))
      start = index
      width = 1
    }
    index += character.length
    width += bytes
  }
  parts.push(line.slice(start))
  return parts.join('\r\n ')
}

/**
 * Unpaid renewals in [today, today + months), as local all-day events.
 * Explicit occurrences preserve end-of-month clamping across calendar apps.
 * Private notes and payment history stay out of the calendar file.
 */
export function calendarICS(ledger: Ledger, today: string, options: CalendarOptions = {}): string {
  const { months = 12, reminderDays, now = new Date() } = options
  if (!isDate(today)) throw new RangeError('Invalid current date.')
  if (!Number.isInteger(months) || months < 1 || months > 24) {
    throw new RangeError('Export between 1 and 24 months.')
  }
  if (
    reminderDays !== undefined &&
    (!Number.isInteger(reminderDays) || reminderDays < 0 || reminderDays > 365)
  ) {
    throw new RangeError('Set a reminder between 0 and 365 days in advance.')
  }

  const first = today.slice(0, 7)
  const last = shiftMonth(first, months)
  const until = last + '-' + pad(Math.min(Number(today.slice(8)), daysInMonth(last)))
  const stamp = now
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d+Z$/, 'Z')
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Duesday//Subscriptions//EN',
    'CALSCALE:GREGORIAN',
  ]
  for (let i = 0; i <= months; i++) {
    const charges = chargesForMonth(ledger, shiftMonth(first, i), today)
    for (const { date, subscription, paid } of charges) {
      if (paid || date >= until) continue
      const day = date.replaceAll('-', '')
      const title = escapeText(
        subscription.name + ' — ' + formatMoney(subscription.cents, ledger.currency),
      )
      lines.push(
        'BEGIN:VEVENT',
        fold(`UID:${escapeText(subscription.id)}-${day}@duesday.local`),
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${day}`,
        `DTEND;VALUE=DATE:${shiftDay(date, 1).replaceAll('-', '')}`,
        fold('SUMMARY:' + title),
        'TRANSP:TRANSPARENT',
      )
      if (reminderDays !== undefined) {
        lines.push(
          'BEGIN:VALARM',
          'ACTION:DISPLAY',
          reminderDays === 0 ? 'TRIGGER:P0D' : `TRIGGER:-P${reminderDays}D`,
          fold('DESCRIPTION:' + title),
          'END:VALARM',
        )
      }
      lines.push('END:VEVENT')
    }
  }
  return [...lines, 'END:VCALENDAR', ''].join('\r\n')
}
