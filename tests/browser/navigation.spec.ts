import { expect, test, type Page } from '@playwright/test'
import { clockTest } from './clock'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const day = (page: Page, value: string) => page.locator(`[data-day="${value}"]`)

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (error) => {
    throw error
  })
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await expect(button(page, 'Choose month, December 2026')).toBeVisible()
})

async function addBill(page: Page, date: string) {
  await page.keyboard.press('n')
  await page.getByLabel('Service name').fill('Calendar test')
  await page.getByLabel('Price').fill('3')
  await page.getByLabel('First bill').fill(date)
  await button(page, 'Save subscription').click()
}

async function pauseOnFirstTurn(page: Page) {
  await page.clock.install({ time: new Date('2030-06-01T12:00:00Z') })
  await page.clock.pauseAt(new Date('2030-06-01T12:00:10Z'))
  await button(page, 'Next month').click()
  await page.clock.runFor(40)
  await expect(page.locator('.leaf')).toHaveAttribute('aria-busy', 'true')
}

test('rapid day steps and Enter select the requested date after crossing a year', async ({
  page,
}) => {
  await day(page, '2026-12-31').focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toContainText('Notion')
  await page.keyboard.press('Escape')
  await expect(day(page, '2027-01-02')).toBeFocused()
})

test('reversing a keyboard step and pressing Space returns to the original day', async ({
  page,
}) => {
  await day(page, '2026-12-31').focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Space')
  await expect(page.getByLabel('First bill')).toHaveValue('2026-12-31')
  await expect(button(page, 'Close')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(day(page, '2026-12-31')).toBeFocused()
})

test('a controlled change supersedes the current turn and its queue', async ({ page }) => {
  await pauseOnFirstTurn(page)
  await button(page, 'Next month').click()
  await addBill(page, '2032-03-02')
  await page.clock.fastForward(2000)
  await expect(button(page, 'Choose month, March 2032')).toBeVisible()
  await expect(page.locator('.leaf')).toHaveAttribute('aria-busy', 'false')
  await expect(day(page, '2032-03-02')).toHaveAccessibleName(/Calendar test/)
})

test('dragging back past the lower calendar limit discards the previous movement', async ({
  page,
}) => {
  await addBill(page, '0001-02-03')
  await expect(button(page, 'Previous month')).toBeDisabled()
  const sheet = page.locator('.leaf')
  const box = (await sheet.boundingBox())!
  const move = (x: number) => page.mouse.move(box.x + box.width * x, box.y + box.height * 0.6)
  await move(0.65)
  await page.mouse.down()
  await move(0.15)
  await expect(sheet).toHaveAttribute('aria-busy', 'true')
  await move(0.85)
  await page.mouse.up()
  await expect(sheet).toHaveAttribute('aria-busy', 'false')
  await expect(button(page, 'Choose month, February 0001')).toBeVisible()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('a pointer held across a turn cannot select a newly printed date', async ({ page }) => {
  await pauseOnFirstTurn(page)
  await day(page, '2026-12-17').hover()
  await page.mouse.down()
  await page.clock.fastForward(1000)
  await expect(button(page, 'Choose month, January 2027')).toBeVisible()
  await page.mouse.up()
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

clockTest(
  'the replay starts in date order without a leftover sort menu or animation',
  async ({ page }) => {
    const firstCharge = page.locator('.charge-name').first()
    const exit = button(page, 'Exit replay')
    await button(page, 'By date').click()
    await button(page, 'By price').click()
    await button(page, 'By price').click()
    await expect(page.locator('.sort-options')).toBeVisible()
    await page.keyboard.press('r')
    await expect(exit).toBeVisible()
    expect(
      await page
        .locator('.charge')
        .evaluateAll((nodes) => nodes.flatMap((node) => node.getAnimations()).length),
    ).toBe(0)
    await expect(page.locator('.sort-options')).toHaveCount(0)
    await expect(firstCharge).toHaveText('Spotify')

    // The first playback callback sets the time origin. Cross into January before exiting.
    await page.clock.runFor(40)
    await page.clock.fastForward(2500)
    await expect(firstCharge).toHaveText('Notion')
    await expect(exit).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(exit).toHaveCount(0)
    await expect(button(page, 'Choose month, December 2026')).toBeVisible()
    await expect(firstCharge).toHaveText('Netflix')
  },
)
