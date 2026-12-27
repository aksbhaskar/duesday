import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { chromium } from '@playwright/test'
import { preview } from 'vite'

const git = async (...args) => {
  const { stdout } = await promisify(execFile)('git', args, {
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  })
  return stdout.trim()
}
const sha = await git('rev-parse', 'HEAD')
const { version } = JSON.parse(await readFile('package.json', 'utf8'))
const server = await preview({
  preview: { host: '127.0.0.1', port: 4377, strictPort: true, open: false },
})
const origin = server.resolvedUrls.local[0]
const scratch = await mkdtemp(join(tmpdir(), 'duesday-install-'))
const browser = await chromium.launch()
try {
  const hashes = await (await fetch(origin + 'SHA256SUMS.txt')).text()
  const lines = hashes.trim().split('\n')
  const tarball = 'duesday-calendar-' + version + '.tgz'
  const downloads = ['duesday-source.zip', 'duesday.bundle', tarball, 'duesday.html', 'duesday.mp4']
  assert.deepEqual(
    lines.map((line) => line.split('  ')[1]),
    downloads,
  )
  for (const line of lines) {
    const [hash, file] = line.split('  ')
    const response = await fetch(origin + file)
    assert.ok(response.ok, file)
    const bytes = Buffer.from(await response.arrayBuffer())
    assert.equal(createHash('sha256').update(bytes).digest('hex'), hash, file)
  }
  console.log('All five downloads match the SHA-256 manifest.')

  for (const [label, source] of [
    ['HTTP', origin + 'git/'],
    ['bundle', resolve('dist/duesday.bundle')],
  ]) {
    const copy = join(scratch, label)
    await git('clone', '-q', source, copy)
    assert.equal(await git('-C', copy, 'rev-parse', 'HEAD'), sha)
    const head = await git('rev-parse', '--symbolic-full-name', 'HEAD')
    if (head !== 'HEAD') assert.equal(await git('-C', copy, 'symbolic-ref', 'HEAD'), head)
    await git('-C', copy, 'fsck', '--no-progress')
    console.log(label + ' clone verified at ' + sha)
  }

  const { files, commit } = await (await fetch(origin + 'source/files.json')).json()
  assert.equal(commit, sha)
  const names = (await git('ls-files', '-z')).split('\0').filter(Boolean)
  assert.deepEqual(Object.keys(files), names)
  for (const name of names) {
    const item = files[name]
    const bytes = await readFile(join(scratch, 'bundle', name))
    if (item.text !== undefined) assert.equal(item.text, bytes.toString('utf8'), name)
    else {
      const url = new URL(item.url, origin + 'source/')
      const data = await (await fetch(url)).arrayBuffer()
      assert.ok(bytes.equals(Buffer.from(data)), name)
    }
  }
  console.log('File browser matches the clone, including all binary files.')
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } })
  page.setDefaultTimeout(6000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error))
  await page.goto(origin)
  assert.equal(await page.title(), 'Duesday · Subscriptions')
  await page.getByRole('button', { name: 'About Duesday' }).waitFor()
  const manifest = await (await fetch(origin + 'app.webmanifest')).json()
  assert.equal(manifest.short_name, 'Duesday')
  for (const icon of manifest.icons) assert.ok((await fetch(new URL(icon.src, origin))).ok)
  await page.goto(origin + 'source/')
  await page.locator('.file-body article').waitFor()
  assert.equal(await page.title(), 'Duesday · Open source')
  assert.equal((await page.locator('.brand').textContent()).trim(), 'Duesday')
  assert.equal(await page.locator('#command').textContent(), 'git clone ./duesday.bundle duesday')
  const download = page.locator('#command-file')
  assert.equal(await download.evaluate((a) => a.href), origin + 'duesday.bundle')
  await page.locator('[data-command]').last().click()
  assert.equal(await download.evaluate((a) => a.href), origin + tarball)
  assert.equal(await page.locator('#command').textContent(), 'npm install ./' + tarball)
  const links = await page.locator('#artifacts a').evaluateAll((list) => list.map((a) => a.href))
  assert.deepEqual(
    links,
    [...downloads, 'SHA256SUMS.txt'].map((path) => origin + path),
  )
  console.log('App and source titles, installation commands and release links verified.')
  await page.getByRole('slider').press('End')
  await page.getByRole('button', { name: 'Reverse page turn' }).click()
  await page.getByRole('button', { name: 'Play page turn' }).waitFor()
  await page.getByRole('searchbox').fill('paper/geometry')
  await page.locator('#tree a').first().click()
  await page.locator('.file-body > pre code').waitFor()
  assert.equal(await page.locator('#file-path').textContent(), 'src/paper/geometry.ts')
  await page.setViewportSize({ width: 360, height: 780 })
  await page.locator('#choose-file').selectOption('docs/component.md')
  await page.locator('article h1').filter({ hasText: 'Duesday Calendar' }).waitFor()
  assert.ok(
    await page.evaluate(() => {
      const article = document.querySelector('article')
      const button = document.querySelector('#copy-code').getBoundingClientRect()
      return article.scrollWidth <= article.clientWidth + 1 && button.right <= innerWidth
    }),
  )
  assert.deepEqual(errors, [])
  console.log('Source search, file view, playback and mobile documentation passed.')
} finally {
  await browser.close()
  await server.close()
  await rm(scratch, { recursive: true })
}
