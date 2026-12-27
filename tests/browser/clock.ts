import { test } from '@playwright/test'

// Pause before the shared navigation hook so a slow click cannot outlast the state under test.
export const clockTest = test.extend({
  page: async ({ page }, use) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' })
    await page.clock.install({ time: new Date('2030-06-01T12:00:00Z') })
    await page.clock.pauseAt(new Date('2030-06-01T12:01:00Z'))
    await use(page)
  },
})
