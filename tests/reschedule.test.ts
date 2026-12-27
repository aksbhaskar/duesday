import { describe, expect, it } from 'vitest'
import { chargesForMonth, demoLedger, DEMO_DATE, type Ledger, type Subscription } from '../src/core'
import { reschedule } from '../src/core/reschedule'

const item: Subscription = {
  id: 'plan',
  icon: 'pine',
  name: 'Plan',
  cents: 500,
  start: '2023-01-31',
  cadence: 'monthly',
}

function preview(dates: string[], changes: Partial<Subscription>, original = item) {
  const ledger: Ledger = {
    subscriptions: [original],
    currency: 'USD',
    paid: dates.map((date) => original.id + '@' + date),
  }
  return reschedule(ledger, { ...original, ...changes }, '2024-01-15')
}

describe('advance payments after a schedule edit', () => {
  it('keeps the sample balance when Spotify moves from the 18th to the 19th', () => {
    const ledger = demoLedger()
    ledger.paid = ['spotify@2026-12-18', 'netflix@2027-01-28']
    const spotify = { ...ledger.subscriptions[2], start: '2026-01-19' }
    const { paid, obsolete } = reschedule(ledger, spotify, DEMO_DATE)
    expect(ledger.paid[0]).toBe('spotify@2026-12-18')
    expect(obsolete).toEqual([])
    expect(paid).toEqual(['spotify@2026-12-19', 'netflix@2027-01-28'])
    ledger.paid = paid
    ledger.subscriptions[2] = spotify
    const bills = chargesForMonth(ledger, '2026-12', DEMO_DATE)
    expect(bills.filter((c) => !c.paid).reduce((sum, c) => sum + c.subscription.cents, 0)).toBe(
      4598,
    )
  })

  it('uses real billing dates for short months and leaves earlier marks alone', () => {
    expect(
      preview(['2023-12-31', '2024-01-31', '2024-02-29', '2024-03-31'], { start: '2023-01-30' }),
    ).toEqual({
      paid: ['plan@2023-12-31', 'plan@2024-01-30', 'plan@2024-02-29', 'plan@2024-03-30'],
      obsolete: [],
    })
  })

  it.each(['yearly', 'quarterly', 'once'] as const)(
    'moves a unique %s bill, including today',
    (cadence) => {
      expect(
        preview(['2024-01-31'], { start: '2024-01-15' }, { ...item, start: '2024-01-31', cadence }),
      ).toEqual({ paid: ['plan@2024-01-15'], obsolete: [] })
    },
  )

  it('retains exact dates even when a new interval removes other renewals', () => {
    expect(preview(['2024-02-29', '2024-01-31', '2024-04-30'], { cadence: 'quarterly' })).toEqual({
      paid: ['plan@2024-01-31', 'plan@2024-04-30'],
      obsolete: ['2024-02-29'],
    })
    expect(preview(['2024-01-31', '2024-02-29'], { end: '2024-01-31' })).toEqual({
      paid: ['plan@2024-01-31'],
      obsolete: ['2024-02-29'],
    })
  })

  it('never guesses between weekly charges, changes of anchor month, or earlier days', () => {
    const weekly = { ...item, cadence: 'weekly' as const, start: '2024-01-15' }
    expect(preview(['2024-01-15', '2024-01-22'], { start: '2024-01-16' }, weekly)).toEqual({
      paid: [],
      obsolete: ['2024-01-15', '2024-01-22'],
    })
    expect(preview(['2024-01-15', '2024-01-22'], { start: '2024-01-22' }, weekly)).toEqual({
      paid: ['plan@2024-01-22'],
      obsolete: ['2024-01-15'],
    })
    for (const start of ['2023-02-20', '2023-01-14']) {
      expect(preview(['2024-01-31'], { start })).toEqual({ paid: [], obsolete: ['2024-01-31'] })
    }
  })

  it('does not double-pay a target or transfer an orphan from an older backup', () => {
    expect(preview(['2024-01-31', '2024-01-30', '2024-02-25'], { start: '2023-01-30' })).toEqual({
      paid: ['plan@2024-01-30'],
      obsolete: ['2024-01-31', '2024-02-25'],
    })
    expect(preview(['2024-02-25'], { name: 'New name', cents: 600 })).toEqual({
      paid: ['plan@2024-02-25'],
      obsolete: [],
    })
  })
})
