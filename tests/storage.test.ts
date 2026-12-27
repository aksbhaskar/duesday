import { describe, it, expect } from 'vitest'
import { decodeLibrary, defaults, planWrite, refreshed } from '../src/app/storage'
import { demoLedger, serializeLedger } from '../src/core'

const encode = (changes: Record<string, unknown> = {}) =>
  JSON.stringify({
    active: 'sample',
    firstDay: 1,
    sample: serializeLedger(demoLedger()),
    personal: serializeLedger(defaults().personal),
    ...changes,
  })

describe('two calendars sharing one local record', () => {
  it('preserves new personal entries even before a storage event arrives', () => {
    const disk = decodeLibrary(
      encode({ personal: serializeLedger(demoLedger()), active: 'personal' }),
    )
    const result = planWrite(defaults(), { firstDay: 0 }, disk)
    expect(result.kind).toBe('write')
    if (result.kind !== 'write') throw new Error('Expected write')
    const fresh = decodeLibrary(result.raw)
    expect(fresh.data.personal.subscriptions).toHaveLength(6)
    expect(fresh.data.active).toBe('personal')
    expect(fresh.data.firstDay).toBe(0)
    expect(result.data.active).toBe('sample')
  })

  it('rejects changes based on an old copy of the same calendar', () => {
    const newer = { ...demoLedger(), paid: ['spotify@2026-12-18'] }
    const disk = decodeLibrary(encode({ sample: serializeLedger(newer) }))
    const result = planWrite(defaults(), { sample: { ...demoLedger(), currency: 'EUR' } }, disk)
    expect(result.kind).toBe('conflict')
    expect(result.data.sample).toEqual(newer)
    expect(result).not.toHaveProperty('raw')
  })

  it('lets an intact calendar save without overwriting damaged data', () => {
    const broken = 'this is a partial file'
    const disk = decodeLibrary(encode({ sample: broken, personal: serializeLedger(demoLedger()) }))
    expect(disk.broken).toEqual(['sample'])
    expect(disk.data.personal).toEqual(demoLedger())
    const result = planWrite(disk.data, { personal: { ...demoLedger(), currency: 'EUR' } }, disk)
    if (result.kind !== 'write') throw new Error('Expected write')
    expect(JSON.parse(result.raw).sample).toBe(broken)
    expect(decodeLibrary(result.raw).data.personal.currency).toBe('EUR')
    expect(planWrite(disk.data, { sample: demoLedger() }, disk).kind).toBe('memory')
  })

  it('never overwrites unreadable storage and keeps the last readable copy', () => {
    for (const text of ['{', 'null', '1', '[]', '']) {
      const disk = decodeLibrary(text)
      const base = { ...defaults(), personal: demoLedger() }
      expect(refreshed(base, disk)).toEqual(base)
      expect(planWrite(base, { active: 'personal' }, disk).kind).toBe('memory')
    }
  })

  it('opens a new library on first launch', () => {
    const first = decodeLibrary(null)
    expect(first.data).toEqual(defaults())
    expect(first.readable).toBe(true)
    expect(first.broken).toEqual([])
  })
})
