import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { clockTest } from './clock'

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true })
}
test.beforeEach(async ({ page }) => {
  page.on('pageerror', (error) => {
    throw error
  })
  await page.goto('/')
  await expect(button(page, 'Next month')).toBeVisible()
})

clockTest('the December to January interaction and return trip', async ({ page }) => {
  const agenda = page.getByRole('region', { name: 'Upcoming payments' })
  await expect(page.locator('.balance .sr')).toHaveText('$58.97 Remaining this month')
  await expect(agenda.locator('.charge')).toHaveCount(4)
  await expect(agenda).toContainText('Tomorrow, Dec 18')
  await expect(page.getByRole('button', { name: /December 2, 2026, Notion, paid/ })).toBeVisible()
  await button(page, 'Next month').click()
  await page.clock.runFor(40)
  await expect(page.locator('.leaf')).toHaveAttribute('aria-busy', 'true')
  await page.clock.fastForward(1000)
  await expect(button(page, 'Choose month, January 2027')).toBeVisible()
  await expect(page.locator('.leaf')).toHaveAttribute('aria-busy', 'false')
  await expect(page.locator('.balance .sr')).toHaveText('$73.96 Due in January')
  await expect(agenda.locator('.charge')).toHaveCount(6)
  await expect(agenda.locator('.charge').first()).toContainText('Saturday, Jan 2')
  await agenda.locator('.charges').evaluate((node) => node.scrollTo(0, node.scrollHeight))
  await expect(agenda.locator('.charge').last()).toBeInViewport()
  await button(page, 'Previous month').click()
  await page.clock.fastForward(1000)
  await expect(button(page, 'Choose month, December 2026')).toBeVisible()
  await expect(page.locator('.balance .sr')).toHaveText('$58.97 Remaining this month')
  await expect(agenda.locator('.charge').first()).toBeInViewport()
})

test('sorting, marking as paid and reversing the payment', async ({ page }) => {
  const rows = page.locator('.charge-name')
  await button(page, 'By date').click()
  await button(page, 'By price').click()
  await expect(rows).toHaveText(['Netflix', 'Figma', 'Spotify', 'Dropbox'])
  await button(page, 'By price').click()
  await button(page, 'By name').click()
  await expect(rows).toHaveText(['Dropbox', 'Figma', 'Netflix', 'Spotify'])
  await page.locator('.charge').filter({ hasText: 'Netflix' }).click()
  await button(page, 'Mark as paid').click()
  await expect(page.locator('.balance .sr')).toContainText('$40.98')
  await page.reload()
  await expect(rows).toHaveCount(3)
  await page.getByRole('button', { name: /December 28, 2026, Netflix, paid/ }).click()
  await button(page, 'Mark as unpaid').click()
  await expect(rows).toHaveCount(4)
  await expect(page.locator('.balance .sr')).toContainText('$58.97')
})

test('jumping to another year, year summary and today', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await button(page, 'Choose month, December 2026').click()
  await button(page, 'Next year').click()
  await button(page, 'August 2027').click()
  await expect(button(page, 'Choose month, August 2027')).toBeVisible()
  await expect(page.locator('.leaf-day')).toHaveCount(42)
  await page.locator('.balance').click()
  await expect(page.getByRole('dialog')).toContainText('$887.52')
  await button(page, 'March, $73.96').click()
  await expect(button(page, 'Choose month, March 2027')).toBeVisible()
  await page.keyboard.press('t')
  await expect(button(page, 'Choose month, December 2026')).toBeVisible()
  await page.keyboard.press('PageUp')
  await expect(page.locator('.balance .sr')).toHaveText('$73.96 Paid in November')
  await expect(page.locator('.leaf')).toHaveAttribute('aria-busy', 'false')
})

test('scrubbing cancels a short pull, commits both directions and never opens a date', async ({
  page,
}) => {
  const box = (await page.locator('.leaf').boundingBox())!
  const move = (y: number) =>
    page.mouse.move(box.x + box.width * 0.5, box.y + box.height * y, { steps: 5 })
  await move(0.85)
  await page.mouse.down()
  await move(0.75)
  await expect(page.locator('.leaf')).toHaveAttribute('aria-busy', 'true')
  await page.waitForTimeout(145)
  await page.mouse.up()
  await expect(page.locator('.leaf')).toHaveAttribute('aria-busy', 'false')
  await expect(button(page, 'Choose month, December 2026')).toBeVisible()
  await move(0.78)
  await page.mouse.down()
  await move(0.23)
  await page.mouse.up()
  await expect(button(page, 'Choose month, January 2027')).toBeVisible()
  await move(0.23)
  await page.mouse.down()
  await move(0.78)
  await page.mouse.up()
  await expect(button(page, 'Choose month, December 2026')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('rapid month controls queue in order', async ({ page }) => {
  for (let n = 0; n < 3; n++) await button(page, 'Next month').click()
  await expect(button(page, 'Choose month, March 2027')).toBeVisible()
  await button(page, 'Previous month').click()
  await button(page, 'Next month').click()
  await expect(page.locator('.leaf')).toHaveAttribute('aria-busy', 'false')
  await expect(button(page, 'Choose month, March 2027')).toBeVisible()
})

test('keyboard day navigation and accessible controls', async ({ page }) => {
  const today = page.locator('[aria-current=date]')
  await today.focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('[data-day="2026-12-18"]')).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toContainText('Spotify')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('[data-day="2026-12-18"]')).toBeFocused()
  const report = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze()
  expect(report.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual(
    [],
  )
})
