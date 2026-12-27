import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => {
    throw error
  })
})

test('the five-second replay hands January back to the user', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/?replay')
  await expect(button(page, 'Exit replay')).toBeVisible()
  await expect(page.locator('.leaf')).toHaveAttribute('aria-busy', 'true', { timeout: 4500 })
  await expect(button(page, 'Choose month, January 2027')).toBeVisible({ timeout: 7000 })
  await expect(page.locator('.balance .sr')).toHaveText('$73.96 Due in January')
  await button(page, 'Previous month').click()
  await expect(button(page, 'Choose month, December 2026')).toBeVisible()
  await page.keyboard.press('r')
  await expect(button(page, 'Exit replay')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(button(page, 'Choose month, December 2026')).toBeVisible()
})

test('the sample replay never writes to the personal calendar', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/?replay')
  await button(page, 'About Duesday').click()
  await button(page, 'Open my calendar').click()
  const amount = page.locator('.balance .sr')
  await expect(amount).toContainText('$0.00')
  await page.goto('/?frame=108')
  await expect(page.locator('.leaf')).toHaveAttribute('aria-busy', 'true')
  await expect(amount).toContainText('$58.97')
  await button(page, 'Exit replay').click()
  await expect(amount).toContainText('$0.00')
  await page.reload()
  await button(page, 'Exit replay').click()
  await expect(amount).toContainText('$0.00')
})

test('small screens and landscape keep the calendar and sort menu in reach', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const [width, height] of [
    [320, 480],
    [375, 667],
    [390, 844],
    [844, 390],
    [1280, 720],
  ]) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    const leaf = page.locator('.leaf')
    const caption = page.locator('.caption')
    await expect(leaf).toBeInViewport({ ratio: 0.99 })
    await expect(button(page, 'About Duesday')).toBeInViewport({ ratio: 0.99 })
    const box = (await leaf.boundingBox())!
    const text = (await caption.boundingBox())!
    expect(box.x > text.x + text.width || box.y > text.y + text.height + 10).toBe(true)
    await button(page, 'By date').click()
    const sort = button(page, 'By name')
    await expect(sort).toBeInViewport({ ratio: 0.98 })
    await sort.click()
    await expect(page.locator('.charge-name').first()).toHaveText('Dropbox')
  }
})

test('the editor, month picker and breakdown have labeled controls and readable text', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const check = async () => {
    await expect(page.getByRole('dialog')).toBeVisible()
    const report = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(
      report.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) })),
    ).toEqual([])
    await button(page, 'Close').click()
  }
  await button(page, 'Choose month, December 2026').click()
  await check()
  await page.locator('.balance').click()
  await check()
  await page.keyboard.press('n')
  await check()
})

test('corrupt storage is preserved while the calendar is still usable', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('duesday.library.v1', 'bad data'))
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('Storage unavailable')
  await page.locator('.charge').first().click()
  await button(page, 'Mark as paid').click()
  await expect(page.locator('.balance .sr')).toContainText('$45.98')
  expect(await page.evaluate(() => localStorage.getItem('duesday.library.v1'))).toBe('bad data')
})
