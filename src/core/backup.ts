import { isDate } from './dates'
import { CADENCES, isCurrency, type Ledger, type Subscription } from './ledger'

export const LIMITS = {
  subscriptions: 250,
  paid: 10_000,
  name: 80,
  notes: 1_000,
  cents: 99_999_999,
  backup: 4_000_000,
} as const

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function identifier(value: unknown, maxLength: number): value is string {
  return (
    typeof value === 'string' &&
    value.length <= maxLength &&
    /^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(value) &&
    !Object.hasOwn(Object.prototype, value)
  )
}

function readSubscription(value: unknown, index: number): Subscription {
  const error = (message: string) => new Error(`Subscription ${index + 1} — ${message}`)
  if (!record(value)) throw error('Expected a subscription record.')
  const { id, name, icon, cents, start, cadence, end, notes } = value
  if (!identifier(id, 80)) throw error('Invalid subscription ID.')
  if (!identifier(icon, 48)) throw error('Invalid icon ID.')
  if (
    typeof name !== 'string' ||
    !name.trim() ||
    name.length > LIMITS.name ||
    /[\u0000-\u001F\u007F\u2028\u2029\uD800-\uDFFF]/u.test(name)
  ) {
    throw error(`The name must be one line of 1–${LIMITS.name} characters.`)
  }
  if (typeof cents !== 'number' || !Number.isInteger(cents) || cents < 0 || cents > LIMITS.cents) {
    throw error(`Use a whole number of cents between 0 and ${LIMITS.cents}.`)
  }
  const period = CADENCES.find((c) => c === cadence)
  if (!period) throw error('Unknown billing frequency.')
  if (!isDate(start)) throw error('The start date must be a valid YYYY-MM-DD date.')
  if (end !== undefined && (!isDate(end) || end < start)) {
    throw error('The end date must be on or after the start date.')
  }
  if (notes !== undefined && (typeof notes !== 'string' || notes.length > LIMITS.notes)) {
    throw error(`Notes must be text of up to ${LIMITS.notes} characters.`)
  }
  // Only copy known, validated fields into app state.
  const item: Subscription = { id, name, icon, cents, start, cadence: period }
  if (end !== undefined) item.end = end
  if (notes !== undefined) item.notes = notes
  return item
}

function readLedger(value: Record<string, unknown>): Ledger {
  const { currency, subscriptions, paid } = value
  if (!isCurrency(currency)) throw new Error('Choose a currency with two decimal places.')
  if (!Array.isArray(subscriptions) || subscriptions.length > LIMITS.subscriptions) {
    throw new Error(`Expected a list of up to ${LIMITS.subscriptions} subscriptions.`)
  }
  if (!Array.isArray(paid) || paid.length > LIMITS.paid) {
    throw new Error(`Expected a list of up to ${LIMITS.paid} paid charges.`)
  }
  const items = Array.from(subscriptions, readSubscription)
  const ids = new Set(items.map((item) => item.id))
  if (ids.size !== items.length) throw new Error('Duplicate subscription IDs in the backup.')

  const keys = new Set<string>()
  for (const key of paid) {
    // The final 11 characters are always @YYYY-MM-DD.
    if (
      typeof key !== 'string' ||
      key.at(-11) !== '@' ||
      !ids.has(key.slice(0, -11)) ||
      !isDate(key.slice(-10))
    ) {
      throw new Error('A paid charge has an invalid subscription ID or date.')
    }
    if (keys.has(key)) throw new Error('Duplicate paid charges in the backup.')
    keys.add(key)
  }
  return { currency, subscriptions: items, paid: [...keys] }
}

export function parseLedger(input: string): Ledger {
  if (input.length > LIMITS.backup) throw new Error('This backup is too large to import.')
  let value: unknown
  try {
    value = JSON.parse(input.trim())
  } catch {
    throw new Error('Choose a valid Duesday JSON backup.')
  }
  if (!record(value) || value.version !== 1) throw new Error('Unsupported Duesday backup version.')
  return readLedger(value)
}

export function serializeLedger(ledger: Ledger): string {
  return JSON.stringify({ version: 1, ...readLedger(ledger) }, null, 2) + '\n'
}
