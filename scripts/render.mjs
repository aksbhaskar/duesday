import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, copyFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

// Each screenshot is rendered by the live calendar at a precise position on
// its replay timeline. The output is independent of the machine's frame rate.
const dir = mkdtempSync(join(tmpdir(), 'duesday-frames-'))
const png = (f) => join(dir, String(f).padStart(3, '0') + '.png')
const output = 'docs/duesday'
mkdirSync('docs', { recursive: true })
const server = await preview({
  preview: { host: '127.0.0.1', port: 4385, strictPort: true, open: false },
})
const base = server.resolvedUrls.local[0]
const browser = await chromium.launch()
const errors = []
try {
  const context = await browser.newContext({
    viewport: { width: 1080, height: 1080 },
    deviceScaleFactor: 1,
    reducedMotion: 'no-preference',
    serviceWorkers: 'block',
  })
  const still = (n) =>
    n <= 25 ? 0 : n >= 268 ? 268 : n >= 150 && n <= 155 ? 150 : n >= 197 && n <= 210 ? 197 : n
  let next = 0
  async function capture() {
    const page = await context.newPage()
    page.on('pageerror', (error) => errors.push(error))
    await page.mouse.move(5, 5)
    while (next < 300) {
      const n = next++
      if (still(n) !== n) continue
      await page.goto(base + '?frame=' + n)
      await page.locator('.leaf-face').waitFor({ timeout: 5000 })
      await page.evaluate(async () => {
        await document.fonts.ready
        await Promise.all([...document.images].map((i) => i.decode()))
      })
      await page.screenshot({ path: png(n), animations: 'disabled' })
    }
  }
  await Promise.all([capture(), capture()])
  if (errors.length) throw errors[0]
  for (let i = 1; i < 300; i++) if (still(i) !== i) copyFileSync(png(still(i)), png(i))
} finally {
  await browser.close()
  await server.close()
}
const encode = (options) => {
  execFileSync(
    'ffmpeg',
    [
      '-v',
      'warning',
      '-nostdin',
      '-y',
      '-framerate',
      '60',
      '-i',
      join(dir, '%03d.png'),
      '-an',
      ...options,
    ],
    { stdio: 'inherit' },
  )
}
encode([
  '-c:v',
  'libx264',
  '-threads',
  '4',
  '-preset',
  'slow',
  '-crf',
  '14',
  '-pix_fmt',
  'yuv420p',
  '-bsf:v',
  'filter_units=remove_types=6',
  '-fflags',
  '+bitexact',
  '-movflags',
  '+faststart',
  output + '.mp4',
])
encode([
  '-vf',
  'fps=30,scale=540:540:flags=lanczos',
  '-vcodec',
  'libwebp_anim',
  '-quality',
  '89',
  '-loop',
  '0',
  output + '.webp',
])
rmSync(dir, { recursive: true })
console.log('Rendered 300 frames to ' + output + '.mp4 and a looping WebP for the README.')
