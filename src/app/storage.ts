import { demoLedger, parseLedger, serializeLedger, type Ledger } from '../core'

export const storageKey = 'duesday.library.v1'
// A deployment can opt in to reading a prior record without modifying it.
// Never inspect other storage keys or replace a newer calendar.
export const previousStorageKey =
  typeof document === 'undefined' ? undefined : document.documentElement.dataset.previousLibrary
const books = ['sample', 'personal'] as const
export type Book = (typeof books)[number]
export type Library = Record<Book, Ledger> & { active: Book; firstDay: 0 | 1 }
export type Update = (changes: Partial<Library>, after?: () => void) => void

export function defaults(): Library {
  return {
    sample: demoLedger(),
    personal: { currency: 'USD', subscriptions: [], paid: [] },
    active: 'sample',
    firstDay: 1,
  }
}

type Snapshot = {
  data: Library
  readable: boolean
  broken: Book[]
  original: Partial<Record<Book, unknown>>
}

export function decodeLibrary(raw: string | null): Snapshot {
  const data = defaults()
  const snapshot: Snapshot = { data, readable: true, broken: [], original: {} }
  if (raw === null) return snapshot
  try {
    const fields = JSON.parse(raw)
    if (!fields || typeof fields !== 'object' || Array.isArray(fields))
      return { ...snapshot, readable: false }
    data.active = fields.active === 'personal' ? 'personal' : 'sample'
    data.firstDay = fields.firstDay === 0 ? 0 : 1
    for (const book of books) {
      try {
        if (typeof fields[book] !== 'string') throw new Error('Unreadable calendar')
        data[book] = parseLedger(fields[book])
      } catch {
        snapshot.broken.push(book)
        snapshot.original[book] = fields[book]
      }
    }
    return snapshot
  } catch {
    return { ...snapshot, readable: false }
  }
}

export function readLibrary() {
  try {
    return decodeLibrary(
      localStorage.getItem(storageKey) ??
        (previousStorageKey ? localStorage.getItem(previousStorageKey) : null),
    )
  } catch {
    return { ...decodeLibrary(null), readable: false }
  }
}

// External writes can refresh either book. They never redirect an open form,
// and a damaged disk entry must not throw away a still-readable in-memory copy.
export function refreshed(current: Library, snapshot: Snapshot): Library {
  if (!snapshot.readable) return current
  const next = { ...snapshot.data, active: current.active }
  for (const book of snapshot.broken) next[book] = current[book]
  return next
}

/** Compare the fields being edited against the latest values inside the write lock. */
export function planWrite(base: Library, changes: Partial<Library>, saved: Snapshot) {
  const incoming = refreshed(base, saved)
  const edited = books.filter((book) => changes[book] !== undefined)
  const data = { ...incoming, ...changes }
  if (!saved.readable || edited.some((book) => saved.broken.includes(book))) {
    return { kind: 'memory' as const, data }
  }

  if (
    edited.some((book) => serializeLedger(base[book]) !== serializeLedger(incoming[book])) ||
    (changes.firstDay !== undefined &&
      base.firstDay !== incoming.firstDay &&
      changes.firstDay !== incoming.firstDay)
  ) {
    return { kind: 'conflict' as const, data: incoming }
  }
  const raw = JSON.stringify({
    ...data,
    active: changes.active ?? saved.data.active,
    sample: serializeLedger(data.sample),
    personal: serializeLedger(data.personal),
    ...saved.original,
  })
  return { kind: 'write' as const, data, raw }
}
