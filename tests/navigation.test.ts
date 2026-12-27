import { expect, it } from 'vitest'
import { inRange } from '../src/calendar/useTurn'

it('only accepts real destination months with room for adjacent dates', () => {
  for (const month of ['0001-02', '2026-12', '9999-11']) expect(inRange(month)).toBe(true)
  for (const month of [
    '0001-01',
    '9999-12',
    '2026-13',
    '2026-00',
    '2026-1',
    '2027',
    '2026-02-15',
  ]) {
    expect(inRange(month)).toBe(false)
  }
})
