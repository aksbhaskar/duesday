import { expect, test, type Page } from '@playwright/test'

const button = (page: Page, name: string | RegExp) =>
  page.getByRole('button', { name, exact: true })

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await button(page, 'Next month').click()
  await button(page, /January 18, 2027, Spotify/).click()
  await button(page, 'Mark as paid').click()
  await button(page, /January 18, 2027, Spotify, paid/).click()
  await button(page, 'Edit').click()
})

test('moving a billing day also moves the advance payment and keeps the viewed month', async ({
  page,
}) => {
  await page.getByLabel('First bill').fill('2026-01-19')
  await button(page, 'Save changes').click()
  await expect(button(page, /January 19, 2027, Spotify, paid/)).toBeVisible()
  await expect(page.locator('.balance .sr')).toContainText('$60.97')
  await page.reload()
  await button(page, 'Next month').click()
  await expect(button(page, /January 19, 2027, Spotify, paid/)).toBeVisible()
})

test('ending a schedule early needs explicit confirmation and preserves a cancelled edit', async ({
  page,
}) => {
  await page.getByLabel(/Ends/).fill('2027-01-17')
  await button(page, 'Save changes').click()
  await expect(page.getByRole('alert')).toContainText('no longer matches')
  await expect(page.getByText('Jan 18, 2027')).toBeVisible()
  await button(page, 'Keep editing').click()
  await expect(page.getByLabel(/Ends/)).toHaveValue('2027-01-17')
  await button(page, 'Save changes').click()
  await button(page, 'Clear paid mark and save').click()
  await expect(button(page, /January 18, 2027, Spotify/)).toHaveCount(0)

  await button(page, 'Previous month').click()
  await button(page, /December 18, 2026, Spotify/).click()
  await button(page, 'Edit').click()
  await page.getByLabel(/Ends/).fill('')
  await button(page, 'Save changes').click()
  await button(page, 'Next month').click()
  await expect(button(page, /January 18, 2027, Spotify$/)).toBeVisible()
  await expect(page.locator('.balance .sr')).toContainText('$73.96')
})

test('reviewing one payment cannot clear a different payment from another tab', async ({
  page,
  context,
}) => {
  await page.getByLabel(/Ends/).fill('2026-12-17')
  await button(page, 'Save changes').click()
  await expect(page.getByText('Jan 18, 2027')).toBeVisible()

  const other = await context.newPage()
  await other.emulateMedia({ reducedMotion: 'reduce' })
  await other.goto('/')
  await button(other, /December 18, 2026, Spotify/).click()
  await button(other, 'Mark as paid').click()
  await button(other, 'Next month').click()
  await button(other, /January 18, 2027, Spotify, paid/).click()
  await button(other, 'Mark as unpaid').click()
  await expect(page.locator('.balance .sr')).toContainText('$73.96')
  await other.close()

  await button(page, 'Clear paid mark and save').click()
  await expect(page.getByText('Dec 18, 2026')).toBeVisible()
  await button(page, 'Keep editing').click()
  await expect(page.getByLabel(/Ends/)).toHaveValue('2026-12-17')
})
