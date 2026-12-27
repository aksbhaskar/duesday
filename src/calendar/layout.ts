import { monthGrid } from '../core'
import type { Mark } from './marks'

export type CalendarMark = Mark & {
  /** ISO civil date, e.g. 2026-12-18. */
  date: string
  paid?: boolean
  /** Optional preloaded artwork. The caller controls loading and origin policy. */
  image?: HTMLImageElement | HTMLCanvasElement | ImageBitmap
}
export type MonthSource = (month: string) => readonly CalendarMark[]

export const months = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
export const monthName = (month: string) => months[Number(month.slice(5, 7)) - 1]
export const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const cellWidth = 49.7

// The canvas and focusable HTML targets share the same page coordinates.
export function layoutPage(
  month: string,
  today: string,
  firstDay: 0 | 1,
  events: readonly CalendarMark[],
) {
  const dates = monthGrid(month, firstDay)
  const rows = dates.length / 7
  const height = 234 / rows
  const byDay = new Map<string, CalendarMark[]>()
  for (const mark of events) {
    const group = byDay.get(mark.date) ?? []
    group.push(mark)
    byDay.set(mark.date, group)
  }
  const cells = dates.map((date, index) => {
    const inMonth = date.startsWith(month)
    return {
      date,
      day: String(Number(date.slice(-2))),
      x: 190 + ((index % 7) - 3) * cellWidth,
      y: 89.7 + height * (Math.floor(index / 7) + 0.5),
      inMonth,
      current: inMonth && date === today,
      events: inMonth ? (byDay.get(date) ?? []) : [],
    }
  })
  return { month, firstDay, height, cells }
}
export type Page = ReturnType<typeof layoutPage>
export type Cell = Page['cells'][number]
