import { readFile } from 'node:fs/promises'
import { test, expect, type Page } from '@playwright/test'
import { parseLedger, serializeLedger, demoLedger } from '../../src/core'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (error) => {
    throw error
  })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.locator('.balance .sr')).toContainText('$58.97')
})

async function library(page: Page) {
  await button(page, 'Manage subscriptions').click()
}
async function transfer(page: Page) {
  await library(page)
  await button(page, 'Export & backup').click()
}

test('personal and sample data stay separate through add, edit, reload and remove', async ({
  page,
}) => {
  await library(page)
  await button(page, 'Open my calendar').click()
  await expect(page.locator('.balance .sr')).toContainText('$0.00')
  await button(page, 'Add a subscription').click()
  await button(page, 'YouTube').click()
  const name = page.getByLabel('Service name')
  await expect(name).toHaveValue('YouTube')
  await name.fill('Studio plan')
  await page.getByLabel('Price').fill('-25')
  await button(page, 'Save subscription').click()
  await expect(page.getByRole('alert')).toContainText('amount')
  await page.getByLabel('Price').fill('25,01')
  await page.getByLabel('First bill').fill('2032-01-31')
  await button(page, 'Save subscription').click()
  await expect(page.locator('.balance .sr')).toHaveText('$25.01 Due in January')
  await button(page, 'Next month').click()
  await expect(page.getByRole('button', { name: /February 29, 2032, Studio plan/ })).toBeVisible()
  await page.locator('.charge').click()
  await button(page, 'Edit').click()
  await page.getByLabel('Price').fill('0.99')
  await page.getByLabel('Notes').fill('Annual review')
  await button(page, 'Save changes').click()
  await expect(page.locator('.balance .sr')).toContainText('$0.99')
  await page.reload()
  await library(page)
  await page.getByRole('button', { name: /All subscriptions 1/ }).click()
  await page.getByRole('button', { name: /Studio plan/ }).click()
  await expect(page.getByRole('dialog')).toContainText('Annual review')
  await button(page, 'Remove').click()
  await button(page, 'Keep subscription').click()
  await button(page, 'Remove').click()
  await button(page, 'Confirm removal').click()
  await expect(page.getByText('No renewals this month')).toBeVisible()
  await library(page)
  await button(page, 'Open sample calendar').click()
  await expect(page.locator('.balance .sr')).toContainText('$58.97')
})

test('multiple renewals on a day and a one-off payment', async ({ page }) => {
  await page.getByRole('button', { name: /December 18, 2026, Spotify/ }).click()
  await button(page, 'Add another on this day').click()
  await page.getByLabel('Service name').fill('Newspaper')
  await page.getByLabel('Price').fill('.50')
  await page.getByLabel('Repeats').selectOption('once')
  await button(page, 'Save subscription').click()
  await expect(page.locator('.balance .sr')).toContainText('$59.47')
  await page.getByRole('button', { name: /December 18, 2026, Newspaper, Spotify/ }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText('Spotify')
  await expect(dialog).toContainText('Newspaper')
  await button(page, 'Close').click()
  await button(page, 'Next month').click()
  await expect(page.locator('.balance .sr')).toContainText('$73.96')
  await expect(page.getByText('Newspaper')).toHaveCount(0)
})

test('import rejects malformed data and requests confirmation before replacing', async ({
  page,
}) => {
  await transfer(page)
  const input = page.locator('input[type=file]')
  const upload = (contents: string) =>
    input.setInputFiles({
      name: 'data.json',
      mimeType: 'application/json',
      buffer: Buffer.from(contents),
    })
  await upload('{"version":1}')
  await expect(page.getByRole('alert')).toBeVisible()
  const sample = demoLedger()
  sample.subscriptions = []
  await upload(serializeLedger(sample))
  await expect(page.getByText(/Replace all subscriptions/)).toBeVisible()
  await button(page, 'Cancel').click()
  await button(page, 'Close').click()
  await expect(page.locator('.balance .sr')).toContainText('$58.97')
  await transfer(page)
  await upload(serializeLedger(sample))
  await button(page, 'Replace subscriptions').click()
  await expect(page.locator('.balance .sr')).toContainText('$0.00')
  await page.reload()
  await expect(page.locator('.balance .sr')).toContainText('$0.00')
  await library(page)
  await button(page, 'Preferences').click()
  await button(page, 'Reset sample calendar').click()
  await button(page, 'Restore sample').click()
  await expect(page.locator('.balance .sr')).toContainText('$58.97')
})

test('export usable backups and reminders', async ({ page }) => {
  await transfer(page)
  async function download(label: string) {
    const result = page.waitForEvent('download')
    await button(page, label).click()
    const file = await result
    const extension = label.includes('.json') ? 'json' : 'ics'
    expect(file.suggestedFilename()).toBe('duesday-sample-2026-12-17.' + extension)
    return readFile(await file.path(), 'utf8')
  }
  expect(parseLedger(await download('Download backup (.json)'))).toEqual(demoLedger())
  await page.getByLabel('Calendar reminder').selectOption('3')
  const ics = await download('Export calendar (.ics)')
  expect(ics).toContain('BEGIN:VCALENDAR')
  expect(ics).toContain('PRODID:-//Duesday//Subscriptions//EN')
  expect(ics).toContain('UID:spotify-20261218@duesday.local')
  expect(ics).toContain('TRIGGER:-P3D')
  expect(ics).toContain('DTSTART;VALUE=DATE:20261218')
  expect(ics).not.toContain('DTSTART;VALUE=DATE:20261202')
  expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(72)
})

test('changing preferences redraws the page, live list and currency', async ({ page }) => {
  await library(page)
  await button(page, 'Preferences').click()
  await page.getByLabel('First day of the week').selectOption('0')
  await page.getByLabel('Currency for').selectOption('EUR')
  await button(page, 'Save preferences').click()
  await expect(page.locator('.balance .sr')).toContainText('€58.97')
  await expect(page.locator('.leaf-day').first()).toHaveAttribute('data-day', '2026-11-29')
  await page.reload()
  await expect(page.locator('.charge-price').first()).toContainText('€12.99')
  await expect(page.locator('.leaf-day').first()).toHaveAttribute('data-day', '2026-11-29')
})

test('a partially written form survives an accidental dismissal', async ({ page }) => {
  await page.keyboard.press('n')
  await page.getByLabel('Service name').fill('Membership')
  await page.getByLabel('Price').fill('19.90')
  await button(page, 'Close').click()
  await button(page, 'Keep editing').click()
  await expect(page.getByLabel('Service name')).toHaveValue('Membership')
  await expect(page.getByLabel('Price')).toHaveValue('19.90')
  await page.keyboard.press('Escape')
  await button(page, 'Discard changes').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('.balance .sr')).toContainText('$58.97')
})

test('search includes paid services and supports a new query', async ({ page }) => {
  await library(page)
  await page.getByRole('button', { name: /All subscriptions 6/ }).click()
  const search = page.getByRole('searchbox')
  await search.fill('gOOgLE')
  await expect(page.locator('.link-row')).toHaveCount(1)
  await expect(page.locator('.link-row')).toContainText('Google One')
  await search.fill('no such service')
  await expect(page.getByRole('status')).toContainText('No matching subscriptions')
  await search.fill('')
  await expect(page.locator('.link-row')).toHaveCount(6)
})

test('another tab cannot redirect a draft or overwrite a newer edit', async ({ page, context }) => {
  const other = await context.newPage()
  await other.emulateMedia({ reducedMotion: 'reduce' })
  await other.goto('/')
  const edit = async (p: Page) => {
    await p.locator('.charge').first().click()
    await button(p, 'Edit').click()
  }
  await edit(page)
  await page.getByLabel('Price').fill('45')
  await library(other)
  await button(other, 'Open my calendar').click()
  await expect(other.locator('.balance .sr')).toContainText('$0.00')
  await expect(page.locator('.balance .sr')).toContainText('$58.97')
  await library(other)
  await button(other, 'Open sample calendar').click()
  await edit(other)
  await other.getByLabel('Price').fill('15')
  await button(other, 'Save changes').click()
  await expect(page.getByRole('alert')).toContainText('changed in another tab')
  await expect(button(page, 'Save changes')).toBeDisabled()
  await button(page, 'Close').click()
  await button(page, 'Discard changes').click()
  await expect(page.locator('.balance .sr')).toContainText('$60.98')
  await other.close()
})
