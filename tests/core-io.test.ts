import { describe, expect, it } from 'vitest'
import {
  DEMO_DATE,
  LIMITS,
  calendarICS,
  demoLedger,
  parseLedger,
  serializeLedger,
  type Ledger,
} from '../src/core'

describe('versioned JSON backups', () => {
  const ledger = demoLedger()
  ledger.subscriptions[0].notes = 'Team 🚀\nPaid from checking'
  ledger.subscriptions[0].end = '2028-03-02'
  ledger.paid.push('spotify@2026-12-18')
  const input = (overrides: Record<string, unknown>) =>
    JSON.stringify({ version: 1, ...ledger, ...overrides })

  it('round-trips the ledger without carrying unknown fields into app state', () => {
    const json = serializeLedger(ledger)
    expect(JSON.parse(json).version).toBe(1)
    expect(parseLedger('\uFEFF' + json)).toEqual(ledger)
    const extended = ledger.subscriptions.map((s) => ({ ...s, unexpected: 'extra' }))
    expect(parseLedger(input({ subscriptions: extended, extra: 1 }))).toEqual(ledger)
  })

  it('rejects unreadable, oversized, or unsupported files before use', () => {
    expect(() => parseLedger('{')).toThrow(/JSON/)
    expect(() => parseLedger(' '.repeat(LIMITS.backup + 1))).toThrow(/too large/)
    expect(() => parseLedger(input({ version: 2 }))).toThrow(/version/)
    expect(() => parseLedger(input({ currency: 'ZZZ' }))).toThrow(/currency/)
    expect(() => parseLedger(input({ subscriptions: Array(251).fill(null) }))).toThrow(/250/)
    expect(() => parseLedger(input({ paid: {} }))).toThrow(/paid/)
  })

  it('rejects bad records with an actionable row number', () => {
    for (const bad of [
      { id: 'x@y' },
      { id: 'toString' },
      { icon: 'constructor' },
      { name: ' ' },
      { name: 'line\nbreak' },
      { name: '\ud800' },
      { name: 'a'.repeat(81) },
      { icon: 'https://127.0.0.1/icon.svg' },
      { cents: '1200' },
      { cents: 0.5 },
      { cents: -1 },
      { cents: LIMITS.cents + 1 },
      { cadence: 'biweekly' },
      { start: '2026-02-29' },
      { end: '2025-12-31' },
      { notes: [] },
    ]) {
      const subscriptions = [ledger.subscriptions[0], { ...ledger.subscriptions[1], ...bad }]
      expect(() => parseLedger(input({ subscriptions }))).toThrow(/Subscription 2/)
    }
  })

  it('checks identity and payment integrity on import and export', () => {
    const subscriptions = [...ledger.subscriptions, ledger.subscriptions[0]]
    expect(() => parseLedger(input({ subscriptions }))).toThrow(/Duplicate/)
    expect(() => serializeLedger({ ...ledger, subscriptions })).toThrow(/Duplicate/)
    for (const paid of [
      ['deleted@2026-12-01'],
      ['spotify@2026-02-29'],
      ['spotify/2026-12-18'],
      [...ledger.paid, ...ledger.paid],
      [false],
    ])
      expect(() => parseLedger(input({ paid }))).toThrow(/paid/)
  })
})

describe('iCalendar export', () => {
  const now = new Date('2026-12-14T12:34:56.789Z')
  const dates = (ics: string) =>
    [...ics.matchAll(/^DTSTART;VALUE=DATE:(\d{8})\r?$/gm)].map((m) => m[1])

  it('includes only unpaid renewals over a rolling interval, with stable per-charge UIDs', () => {
    const ledger = demoLedger()
    ledger.paid.push('netflix@2026-12-28')
    const ics = calendarICS(ledger, '2026-12-18', { now, months: 1 })
    expect(dates(ics)).toEqual(['20261218', '20261221', '20261224', '20270102', '20270106'])
    expect(ics).toContain('UID:spotify-20261218@duesday.local\r\n')
    expect(ics).toContain('DTSTAMP:20261214T123456Z\r\n')
    expect(ics).toContain('DTEND;VALUE=DATE:20261219\r\n')
    expect(ics).toContain('SUMMARY:Spotify — $12.99\r\n')
    expect(ics).not.toContain('VALARM')
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
    expect(dates(calendarICS(ledger, DEMO_DATE))).toHaveLength(71)
  })

  it('preserves billing anchors, including leap day, and optional display alarms', () => {
    const ledger = demoLedger()
    ledger.subscriptions = [{ ...ledger.subscriptions[0], start: '2024-01-31' }]
    const ics = calendarICS(ledger, '2024-01-31', { now, months: 3, reminderDays: 2 })
    expect(dates(ics)).toEqual(['20240131', '20240229', '20240331'])
    expect(ics.match(/TRIGGER:-P2D/g)).toHaveLength(3)
    expect(ics).toContain('ACTION:DISPLAY')
    expect(ics).toContain('DTEND;VALUE=DATE:20240301')
    expect(calendarICS(ledger, '2024-01-31', { reminderDays: 0 })).toContain('TRIGGER:P0D')
  })

  it('escapes text, keeps notes private and folds Unicode by UTF-8 octets', () => {
    const name = 'A, B; C\\D ' + '🍏漢å'.repeat(16)
    const ledger: Ledger = {
      currency: 'USD',
      paid: [],
      subscriptions: [
        {
          ...demoLedger().subscriptions[0],
          id: 'a'.repeat(80),
          start: DEMO_DATE,
          name,
          notes: 'Private',
          cents: 120099,
          cadence: 'once',
        },
      ],
    }
    const ics = calendarICS(ledger, DEMO_DATE, { now, reminderDays: 1 })
    for (const line of ics.split('\r\n'))
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
    const unfolded = ics.replaceAll('\r\n ', '')
    expect(unfolded).toContain('SUMMARY:A\\, B\\; C\\\\D ' + '🍏漢å'.repeat(16) + ' — $1\\,200.99')
    expect(ics).not.toContain('Private')
    expect(ics.replaceAll('\r\n', '')).not.toMatch(/[\r\n]/)
  })

  it('rejects out-of-range parameters and handles empty calendars', () => {
    const ledger = demoLedger()
    for (const options of [{ reminderDays: -1 }, { months: 1.5 }, { months: 999 }]) {
      expect(() => calendarICS(ledger, DEMO_DATE, options)).toThrow(RangeError)
    }
    expect(calendarICS({ ...ledger, subscriptions: [] }, DEMO_DATE)).not.toContain('VEVENT')
  })
})
