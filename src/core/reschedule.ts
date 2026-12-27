import { chargesForMonth, type Ledger, type Subscription } from './ledger'

/** Preview an edit. The caller must confirm any dates left without a payment. */
export function reschedule(ledger: Ledger, next: Subscription, today: string) {
  const old = ledger.subscriptions.find((item) => item.id === next.id)
  const obsolete: string[] = []
  if (!old || (old.start === next.start && old.cadence === next.cadence && old.end === next.end)) {
    return { paid: ledger.paid, obsolete }
  }

  // A month identifies one bill for these schedules. Weekly bills can share
  // the same month, so only an exact date match is safe for them.
  const dayOnly =
    old.cadence !== 'weekly' &&
    old.cadence === next.cadence &&
    old.start.slice(0, 7) === next.start.slice(0, 7) &&
    old.end === next.end
  const bills = (item: Subscription, month: string) =>
    chargesForMonth({ currency: ledger.currency, subscriptions: [item], paid: [] }, month, today)
  const existing = new Set(ledger.paid)
  const paid: string[] = []
  for (const key of ledger.paid) {
    const date = key.slice(-10)
    if (!key.startsWith(next.id + '@') || date < today) {
      paid.push(key)
      continue
    }

    const month = date.slice(0, 7)
    const renewals = bills(next, month)
    if (renewals.some((bill) => bill.key === key)) {
      paid.push(key)
      continue
    }
    const replacement = renewals[0]
    if (
      dayOnly &&
      replacement &&
      replacement.date >= today &&
      !existing.has(replacement.key) &&
      bills(old, month)[0]?.key === key
    ) {
      paid.push(replacement.key)
    } else {
      obsolete.push(date)
    }
  }
  return { paid, obsolete: obsolete.sort() }
}
