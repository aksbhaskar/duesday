import { test, expect, type Page } from '@playwright/test'
import { demoLedger, serializeLedger } from '../../src/core'
import { defaults, storageKey } from '../../src/app/storage'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
function record(sample = demoLedger(), personal = serializeLedger(defaults().personal)) {
  return JSON.stringify({
    active: 'sample',
    firstDay: 1,
    sample: serializeLedger(sample),
    personal,
  })
}
test.beforeEach(async ({ page }) => {
  page.on('pageerror', (error) => {
    throw error
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(button(page, 'Next month')).toBeVisible()
})

test('a same-origin upgrade carries both calendars into Duesday on the first edit', async ({
  page,
}) => {
  const previousStorageKey = 'test.library.v1'
  await page.route('**/', async (route) => {
    const response = await route.fetch()
    const html = await response.text()
    await route.fulfill({
      response,
      body: html.replace('<html ', `<html data-previous-library="${previousStorageKey}" `),
    })
  })
  const personal = serializeLedger({ ...demoLedger(), currency: 'EUR' })
  const previous = record({ ...demoLedger(), paid: ['spotify@2026-12-18'] }, personal)
  await page.evaluate(
    ([key, raw]) => localStorage.setItem(key, raw),
    [previousStorageKey, previous],
  )
  await page.reload()
  await expect(page.locator('.balance .sr')).toContainText('$45.98')
  expect(await page.evaluate((key) => localStorage.getItem(key), storageKey)).toBeNull()
  await page.locator('.charge').first().click()
  await button(page, 'Mark as paid').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const saved = await page.evaluate((key) => localStorage.getItem(key), storageKey)
  expect(JSON.parse(saved!).personal).toBe(personal)
  expect(await page.evaluate((key) => localStorage.getItem(key), previousStorageKey)).toBe(previous)
  await page.reload()
  await expect(page.locator('.balance .sr')).toContainText('$29.98')
})

test('a queued restore is invalidated when another tab changes the ledger', async ({
  page,
  context,
}) => {
  const other = await context.newPage()
  await other.goto('/')
  await button(page, 'Manage subscriptions').click()
  await button(page, 'Export & backup').click()
  await page.locator('input[type=file]').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: Buffer.from(serializeLedger(defaults().personal)),
  })
  await expect(button(page, 'Replace subscriptions')).toBeVisible()
  await other.locator('.charge').first().click()
  await button(other, 'Mark as paid').click()
  await expect(page.getByRole('alert')).toContainText('changed in another tab')
  await expect(button(page, 'Replace subscriptions')).toHaveCount(0)
  await button(page, 'Return to backups').click()
  await button(page, 'Close').click()
  await expect(page.locator('.balance .sr')).toContainText('$45.98')
  await other.close()
})

test('the final disk check catches a change even without a storage event', async ({ page }) => {
  await page.locator('.charge').first().click()
  const newer = record({ ...demoLedger(), paid: ['figma@2026-12-21'] })
  await page.evaluate(([key, raw]) => localStorage.setItem(key, raw), [storageKey, newer])
  await button(page, 'Mark as paid').click()
  await expect(page.getByRole('alert')).toContainText('changed in another tab')
  expect(await page.evaluate((key) => localStorage.getItem(key), storageKey)).toBe(newer)
  await button(page, 'Mark as paid').click()
  await expect(page.locator('.balance .sr')).toContainText('$29.98')
})

test('one damaged book leaves the other usable and saved', async ({ page }) => {
  const broken = record(demoLedger(), 'partially written')
  await page.evaluate(([key, raw]) => localStorage.setItem(key, raw), [storageKey, broken])
  await page.reload()
  await page.locator('.charge').first().click()
  await button(page, 'Mark as paid').click()
  await expect(page.locator('.balance .sr')).toContainText('$45.98')
  await page.reload()
  await expect(page.locator('.balance .sr')).toContainText('$45.98')
  await button(page, 'Manage subscriptions').click()
  await button(page, 'Open my calendar').click()
  await expect(page.getByRole('alert')).toContainText('could not be read')
  const stored = await page.evaluate((key) => localStorage.getItem(key), storageKey)
  expect(JSON.parse(stored!).personal).toEqual('partially written')
})
