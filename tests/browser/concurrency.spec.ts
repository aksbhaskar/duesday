import { test, expect, type Page } from '@playwright/test'
import { storageKey } from '../../src/app/storage'
import { parseLedger } from '../../src/core'

const mark = (page: Page) => page.getByRole('button', { name: 'Mark as paid', exact: true }).click()

test('two simultaneous saves reject a stale change and allow a safe retry', async ({
  context,
  page,
}) => {
  const other = await context.newPage()
  const both = [page, other]
  await Promise.all(
    both.map(async (tab, index) => {
      await tab.emulateMedia({ reducedMotion: 'reduce' })
      await tab.goto('/')
      await tab.locator('.charge').nth(index).click()
    }),
  )
  // Queue both button clicks behind the same lock to exercise the race
  // without depending on network latency, timers or tab focus.
  await page.evaluate(
    (key) =>
      new Promise<void>((acquired) => {
        void navigator.locks.request(key, async () => {
          acquired()
          await new Promise<void>((release) => {
            window.addEventListener('unlock-test', () => release(), { once: true })
          })
        })
      }),
    storageKey,
  )
  try {
    await Promise.all(both.map(mark))
  } finally {
    await page.evaluate(() => {
      window.dispatchEvent(new Event('unlock-test'))
    })
  }
  const alerts = () => Promise.all(both.map((tab) => tab.getByRole('alert').count()))
  await expect.poll(async () => (await alerts()).sort()).toEqual([0, 1])
  const prompt = both[(await alerts()).indexOf(1)]
  await expect(prompt.getByRole('alert')).toContainText('changed in another tab')
  await mark(prompt)
  for (const tab of both) await expect(tab.locator('.balance .sr')).toContainText('$29.98')
  const record = await page.evaluate((key) => localStorage.getItem(key), storageKey)
  expect(parseLedger(JSON.parse(record!).sample).paid.sort()).toEqual([
    'figma@2026-12-21',
    'spotify@2026-12-18',
  ])
  await other.close()
})

test('a full storage quota cannot cause a later edit to replace another tab’s data', async ({
  page,
  context,
}) => {
  await page.addInitScript((key) => {
    const save = Storage.prototype.setItem
    let first = true
    Storage.prototype.setItem = function (name, value) {
      if (first && name === key) {
        first = false
        throw new DOMException('Storage full', 'QuotaExceededError')
      }
      save.call(this, name, value)
    }
  }, storageKey)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.locator('.charge').first().click()
  await mark(page)
  await expect(page.getByRole('alert')).toContainText('Storage unavailable')

  const other = await context.newPage()
  await other.goto('/')
  await other.locator('.charge').last().click()
  await mark(other)
  await expect(other.locator('.balance .sr')).toContainText('$40.98')

  await page.locator('.charge').first().click()
  await mark(page)
  await expect(page.locator('.balance .sr')).toContainText('$29.98')
  await other.reload()
  await expect(other.locator('.balance .sr')).toContainText('$40.98')
  await other.close()
})
