import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { extname } from 'node:path'

const dist = new URL('../dist/', import.meta.url)
const file = (path) => new URL(path, dist)
const text = (path) => readFileSync(file(path), 'utf8')

// The pinned React, React DOM and Scheduler packages share one MIT notice.
const licenses =
  [
    ['Duesday', '../LICENSE'],
    ['React, React DOM and Scheduler', '../node_modules/react/LICENSE'],
    ['Inter', '../node_modules/@fontsource-variable/inter/LICENSE'],
  ]
    .map(([name, path]) => name + '\n\n' + text(path).trim())
    .join('\n\n\n') + '\n'
writeFileSync(file('licenses.txt'), licenses)

const files = readdirSync(dist, { recursive: true })
  .map((name) => name.replaceAll('\\', '/'))
  .filter(
    (name) =>
      name !== 'sw.js' &&
      /^(index\.html|licenses\.txt|.+\.(js|css|woff2|png|svg|webmanifest))$/.test(name),
  )
  .sort()

// Keep the portable copy completely independent of its location, including file://.
const mime = { '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.png': 'image/png' }
function inline(path, base = dist) {
  const url = new URL(path, base)
  const type = mime[extname(url.pathname)]
  if (!type || !url.href.startsWith(dist.href)) throw new Error('Cannot inline ' + path)
  return `data:${type};base64,${readFileSync(url).toString('base64')}`
}

if (files.filter((name) => name.endsWith('.js')).length !== 1) {
  throw new Error('The portable build requires a single JavaScript bundle.')
}
const standalone = text('index.html')
  .replace(/<link\b[^>]*href="([^"]+)"[^>]*>/g, (tag, href) => {
    if (tag.includes('rel="manifest"')) return ''
    if (!tag.includes('rel="stylesheet"')) return tag.replace(href, inline(href))
    const css = text(href).replace(/url\(["']?([^"')]+)["']?\)/g, (ref, path) =>
      /^(data:|#)/.test(path) ? ref : `url("${inline(path, file(href))}")`,
    )
    return `<style>${css}</style>`
  })
  .replace(
    '</head>',
    () => `<script type="text/plain" id="licenses">\n${licenses}</script>\n</head>`,
  )
  .replace(/<script\b[^>]*src="([^"]+)"[^>]*><\/script>/g, (_, src) => {
    const js = text(src).replace(/<\/script/gi, '<\\/script')
    return `<script type="module">\nwindow.__DUESDAY_PORTABLE__=true;\n${js}\n</script>`
  })
if (
  !standalone.includes('window.__DUESDAY_PORTABLE__=true;') ||
  !standalone.includes('data:font/woff2;base64,')
) {
  throw new Error('Expected inline JavaScript and Inter in the portable build.')
}
writeFileSync(file('duesday.html'), standalone)

// Serialize this function into sw.js. A complete revision installs atomically,
// so a broken deploy cannot replace the last working offline copy.
function worker(files, revision) {
  const scope = self.registration.scope
  const prefix = 'duesday:' + scope + '#'
  const name = prefix + revision
  const urls = new Set(files.map((path) => new URL(path, scope).href))
  const index = new URL('index.html', scope).href

  async function install() {
    const cache = await caches.open(name)
    const requests = [...urls].map((url) => new Request(url, { cache: 'reload' }))
    await cache.addAll(requests)
    await self.skipWaiting()
  }

  async function activate() {
    const keys = await caches.keys()
    const stale = keys.filter((key) => key.startsWith(prefix) && key !== name)
    await Promise.all(stale.map((key) => caches.delete(key)))
    await self.clients.claim()
  }

  async function serve(key, request) {
    const hit = await caches.match(key, { cacheName: name }).catch(() => undefined)
    if (!hit) return fetch(request)
    // Some hosts redirect index.html to the directory URL. Navigation cannot
    // reuse a redirected response, so return the same bytes and headers.
    return hit.redirected ? new Response(hit.body, hit) : hit
  }

  self.addEventListener('install', (event) => event.waitUntil(install()))
  self.addEventListener('activate', (event) => event.waitUntil(activate()))
  self.addEventListener('fetch', (event) => {
    const { request } = event
    if (request.method !== 'GET') return
    const url = new URL(request.url)
    if (request.mode === 'navigate') {
      url.search = ''
      if (url.href === scope) url.href = index
    }
    if (!urls.has(url.href)) return
    event.respondWith(serve(url.href, request))
  })
}

const hash = createHash('sha256').update(JSON.stringify(files))
for (const name of files) hash.update(readFileSync(file(name)))
const revision = hash.digest('hex').slice(0, 20)
writeFileSync(file('sw.js'), `(${worker})(${JSON.stringify(files)}, "${revision}")\n`)
