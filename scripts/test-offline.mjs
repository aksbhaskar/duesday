import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

const server = await preview({
  preview: { host: '127.0.0.1', port: 4371, strictPort: true, open: false },
})
const base = server.resolvedUrls.local[0]
const browser = await chromium.launch()
const errors = []
async function calendar(context, url) {
  const page = await context.newPage()
  page.on('pageerror', (error) => errors.push(error))
  page.setDefaultTimeout(6000)
  const requests = []
  page.on('request', (r) => requests.push(r.url()))
  const response = await page.goto(url)
  await page.locator('.leaf-face').waitFor()
  await page.getByRole('button', { name: 'Next month' }).click()
  await page.getByRole('button', { name: 'Choose month, January 2027' }).waitFor()
  await page.locator('.charge').first().click()
  await page.getByRole('button', { name: 'Mark as paid' }).click()
  // An asynchronous Web Lock can outlive the click. The dialog closes only
  // after the write completes, so a reload cannot race the storage check.
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  assert.equal(await page.getByRole('alert').count(), 0)
  assert.match(await page.locator('.balance .sr').textContent(), /61\.96/)
  await page.reload()
  await page.locator('.leaf-face').waitFor()
  await page.getByRole('button', { name: 'Next month' }).click()
  await page.getByRole('button', { name: 'Choose month, January 2027' }).waitFor()
  assert.match(await page.locator('.balance .sr').textContent(), /61\.96/)
  const fonts = await page.evaluate(() =>
    [...document.fonts].some((font) => font.family.includes('Inter') && font.status === 'loaded'),
  )
  assert.ok(fonts)
  return { page, requests, response }
}

try {
  const standalone = await browser.newContext({ offline: true, reducedMotion: 'reduce' })
  const file = pathToFileURL(resolve('dist/duesday.html')).href
  const portable = await calendar(standalone, file)
  assert.equal(
    await portable.page.locator('link[rel=stylesheet],link[rel=manifest],script[src]').count(),
    0,
  )
  assert.equal(portable.requests.filter((url) => url.startsWith('http')).length, 0)
  console.log('Portable file opened offline with embedded fonts and persisted changes.')
  await standalone.close()

  const web = await browser.newContext({ reducedMotion: 'reduce' })
  const first = await web.newPage()
  await first.goto(base)
  await first.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 6000 })
  await first.close()
  await web.setOffline(true)
  const cold = await calendar(web, base + '?offline')
  assert.equal(cold.response.fromServiceWorker(), true)
  assert.equal(
    await cold.page.evaluate(async () => {
      try {
        await fetch('./outside-the-cache')
        return true
      } catch {
        return false
      }
    }),
    false,
  )
  assert.deepEqual(errors, [])
  console.log('Offline web app reopened from cache, accepted edits and navigated months.')
} finally {
  await browser.close()
  await server.close()
}
