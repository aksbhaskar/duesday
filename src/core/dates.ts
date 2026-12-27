// A charge belongs to a civil date, not an instant. Only todayISO reads the
// user's time zone. Arithmetic in UTC keeps DST out of the date calculations.
export function isMonth(value: unknown): value is string {
  return (
    typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) && !value.startsWith('0000')
  )
}

export function isDate(value: unknown): value is string {
  if (typeof value !== 'string' || value.length !== 10 || !isMonth(value.slice(0, 7))) return false
  if (!/^-\d{2}$/.test(value.slice(7))) return false
  // A Date may normalize February 30 into March instead of rejecting it.
  return new Date(value).getUTCDate() === Number(value.slice(8))
}

export const pad = (n: number) => String(n).padStart(2, '0')

export function todayISO(date = new Date()): string {
  const result = `${String(date.getFullYear()).padStart(4, '0')}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  if (!isDate(result)) throw new RangeError('Invalid local date.')
  return result
}

function checkedISO(date: Date): string {
  const year = date.getUTCFullYear()
  if (!(year >= 1 && year <= 9999)) throw new RangeError('Date outside years 0001–9999.')
  return date.toISOString().slice(0, 10)
}

export function shiftDay(date: string, delta: number): string {
  if (!isDate(date) || !Number.isInteger(delta)) throw new RangeError('Invalid day or day offset.')
  const result = new Date(date)
  result.setUTCDate(result.getUTCDate() + delta)
  return checkedISO(result)
}

export function shiftMonth(month: string, delta: number): string {
  if (!isMonth(month) || !Number.isInteger(delta))
    throw new RangeError('Invalid month or month offset.')
  const result = new Date(month + '-01')
  result.setUTCMonth(result.getUTCMonth() + delta)
  return checkedISO(result).slice(0, 7)
}

export function daysInMonth(month: string): number {
  if (!isMonth(month)) throw new RangeError('Invalid month.')
  const date = new Date(month + '-01')
  date.setUTCMonth(date.getUTCMonth() + 1, 0)
  return date.getUTCDate()
}

/** Five or six complete weeks, including the neighboring months' dates. */
export function monthGrid(month: string, weekStartsOn: 0 | 1 = 1): string[] {
  if (weekStartsOn !== 0 && weekStartsOn !== 1) throw new RangeError('Choose Sunday or Monday.')
  const first = month + '-01'
  const offset = (new Date(first).getUTCDay() + 7 - weekStartsOn) % 7
  const length = offset + daysInMonth(month) > 35 ? 42 : 35
  return Array.from({ length }, (_, i) => shiftDay(first, i - offset))
}
