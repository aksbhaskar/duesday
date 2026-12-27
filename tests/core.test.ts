import { describe, expect, it } from 'vitest'
import {
  DEMO_DATE,
  chargesForMonth,
  demoLedger,
  formatMoney,
  isCurrency,
  isDate,
  isMonth,
  monthGrid,
  shiftDay,
  shiftMonth,
  todayISO,
  type Ledger,
  type Subscription,
} from '../src/core'

describe('civil dates', () => {
  it('reads the local calendar and moves by whole days across DST and leap days', () => {
    expect(todayISO(new Date(2026, 2, 8, 0, 1))).toBe('2026-03-08')
    expect(todayISO(new Date(2026, 10, 1, 23, 59))).toBe('2026-11-01')
    expect(shiftDay('2026-03-07', 2)).toBe('2026-03-09')
    expect(shiftDay('2026-11-02', -2)).toBe('2026-10-31')
    expect(shiftDay('2024-03-01', -1)).toBe('2024-02-29')
    expect(shiftMonth('2027-01', -13)).toBe('2025-12')
    expect(shiftMonth('0099-12', 1)).toBe('0100-01')
  })

  it('rejects malformed dates and arithmetic outside the ISO year range', () => {
    expect(isDate('2000-02-29')).toBe(true)
    for (const day of ['1900-02-29', '2100-02-29', '2025-04-31', '2025-11-00', '2025-2-01', null]) {
      expect(isDate(day)).toBe(false)
    }
    expect(isMonth('2026-13')).toBe(false)
    expect(isMonth('0000-12')).toBe(false)
    expect(() => shiftDay('2026-02-29', 1)).toThrow(RangeError)
    expect(() => shiftMonth('9999-12', 1)).toThrow(RangeError)
    expect(() => shiftMonth('2026-12', 0.5)).toThrow(RangeError)
    expect(() => todayISO(new Date(NaN))).toThrow(RangeError)
  })

  it.each([
    ['2026-12', 1, '2026-11-30', '2027-01-03', 35],
    ['2027-01', 1, '2026-12-28', '2027-01-31', 35],
    ['2027-01', 0, '2026-12-27', '2027-02-06', 42],
    ['2027-02', 1, '2027-02-01', '2027-03-07', 35],
    ['2027-05', 1, '2027-04-26', '2027-06-06', 42],
  ] as const)('lays out %s with weekday %i first', (month, start, first, last, length) => {
    const grid = monthGrid(month, start)
    expect(grid).toHaveLength(length)
    expect(grid[0]).toBe(first)
    expect(grid.at(-1)).toBe(last)
    expect(new Set(grid).size).toBe(length)
  })
})

const scheduled = (changes: Partial<Subscription>): Ledger => ({
  currency: 'USD',
  paid: [],
  subscriptions: [
    {
      id: 'sample',
      name: 'Sample',
      icon: 'sample',
      cents: 1500,
      start: '2024-01-31',
      cadence: 'monthly',
      ...changes,
    },
  ],
})
const dates = (ledger: Ledger, month: string) =>
  chargesForMonth(ledger, month, DEMO_DATE).map((charge) => charge.date)

describe('renewals', () => {
  it('matches the December and January calendars, paid checks, and totals', () => {
    const ledger = demoLedger()
    const december = chargesForMonth(ledger, '2026-12', DEMO_DATE)
    const january = chargesForMonth(ledger, '2027-01', DEMO_DATE)
    expect(december.map((charge) => charge.date.slice(8))).toEqual([
      '02',
      '06',
      '18',
      '21',
      '24',
      '28',
    ])
    expect(december.filter((c) => c.paid).map((c) => c.subscription.id)).toEqual([
      'notion',
      'google-one',
    ])
    const totals = [december, january].map((charges) =>
      charges.reduce((total, c) => total + (c.paid ? 0 : c.subscription.cents), 0),
    )
    expect(totals.map((cents) => formatMoney(cents, ledger.currency))).toEqual(['$58.97', '$73.96'])
    expect(ledger).toEqual(demoLedger())
  })

  it('clamps to each month independently and respects an inclusive end', () => {
    const ledger = scheduled({ end: '2025-02-28' })
    expect(dates(ledger, '2023-12')).toEqual([])
    expect(dates(ledger, '2024-02')).toEqual(['2024-02-29'])
    expect(dates(ledger, '2024-03')).toEqual(['2024-03-31'])
    expect(dates(ledger, '2025-02')).toEqual(['2025-02-28'])
    expect(dates(ledger, '2025-03')).toEqual([])
    expect(dates(scheduled({ end: '2024-02-28' }), '2024-02')).toEqual([])
  })

  it('keeps yearly and quarterly anniversaries anchored across years', () => {
    const yearly = scheduled({ cadence: 'yearly', start: '2024-02-29' })
    expect(dates(yearly, '2025-02')).toEqual(['2025-02-28'])
    expect(dates(yearly, '2025-03')).toEqual([])
    expect(dates(yearly, '2028-02')).toEqual(['2028-02-29'])
    const quarterly = scheduled({ cadence: 'quarterly', start: '2025-10-31' })
    expect(dates(quarterly, '2026-01')).toEqual(['2026-01-31'])
    expect(dates(quarterly, '2026-03')).toEqual([])
    expect(dates(quarterly, '2026-04')).toEqual(['2026-04-30'])
  })

  it('handles one-time charges and months with five weekly renewals', () => {
    const once = scheduled({ cadence: 'once' })
    expect(dates(once, '2024-01')).toEqual(['2024-01-31'])
    expect(dates(once, '2024-02')).toEqual([])
    const weekly = scheduled({ cadence: 'weekly', start: '2026-11-24', end: '2027-01-11' })
    expect(dates(weekly, '2026-11')).toEqual(['2026-11-24'])
    expect(dates(weekly, '2026-12')).toEqual([
      '2026-12-01',
      '2026-12-08',
      '2026-12-15',
      '2026-12-22',
      '2026-12-29',
    ])
    expect(dates(weekly, '2027-01')).toEqual(['2027-01-05'])
  })

  it('sorts shared dates and tracks each payment independently, including today', () => {
    const ledger = scheduled({ name: 'Zulu' })
    ledger.subscriptions.push({ ...ledger.subscriptions[0], id: 'other', name: 'Able' })
    ledger.paid.push('sample@2024-01-31')
    const current = chargesForMonth(ledger, '2024-01', '2024-01-31')
    expect(current.map(({ key, paid }) => [key, paid])).toEqual([
      ['other@2024-01-31', false],
      ['sample@2024-01-31', true],
    ])
    expect(chargesForMonth(ledger, '2024-02', '2024-01-31').every((c) => !c.paid)).toBe(true)
    expect(chargesForMonth(ledger, '2024-01', '2024-02-01').every((c) => c.paid)).toBe(true)
  })

  it('formats only integer hundredths in supported two-decimal currencies', () => {
    expect(formatMoney(0, 'USD')).toBe('$0.00')
    expect(formatMoney(1, 'EUR')).toBe('€0.01')
    expect(formatMoney(120_050, 'GBP')).toBe('£1,200.50')
    for (const currency of ['ZZZ', 'JPY', 'KWD', 'usd', undefined])
      expect(isCurrency(currency)).toBe(false)
    expect(() => formatMoney(0.1, 'USD')).toThrow(RangeError)
    expect(() => formatMoney(5, 'JPY')).toThrow(RangeError)
  })
})
