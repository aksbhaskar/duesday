import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const root = fileURLToPath(new URL('..', import.meta.url))
const dist = join(root, 'dist')
const site = join(dist, 'source')
const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version
const tag = 'v' + version
const draft = process.argv.includes('--draft')
const run = (cwd, ...args) =>
  execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 }).trim()
const git = (...args) => run(root, ...args)
if (!draft && git('status', '--porcelain')) {
  throw new Error('Commit your changes first so the build and all the downloads agree.')
}
const commit = draft ? 'draft' : git('rev-parse', 'HEAD')

await build({
  root: join(root, 'site'),
  base: './',
  publicDir: false,
  configFile: false,
  build: { outDir: site, emptyOutDir: true, target: 'es2022' },
})

const files = {}
const paths = git('ls-files', '-z').split('\0').filter(Boolean)
if (!paths.length) throw new Error('The source browser needs tracked project files.')
for (const path of paths) {
  const filename = join(root, path)
  if (!lstatSync(filename).isFile()) {
    throw new Error('Only regular files can be displayed in the source browser. Check ' + path)
  }
  const data = readFileSync(filename)
  const size = data.byteLength
  if (path.endsWith('.png') && path.startsWith('public/')) {
    files[path] = { url: '../' + path.slice(7), size }
  } else if (path.endsWith('.webp') || path.endsWith('.mp4')) {
    const target = path.split('/').at(-1)
    copyFileSync(filename, join(dist, target))
    files[path] = { url: '../' + target, size }
  } else if (!data.includes(0)) {
    files[path] = { text: data.toString('utf8'), size }
  } else {
    throw new Error('Choose a preview format for binary file ' + path)
  }
}

// Only the public Git protocol files are served. The working tree's .git,
// repository configuration, hooks, reflogs, and untracked files stay local.
function repository() {
  const bare = mkdtempSync(join(tmpdir(), 'duesday-public-'))
  const local = (...args) => run(bare, ...args)
  const output = join(dist, 'git')
  const copy = (path) => {
    const dest = join(output, path)
    mkdirSync(dirname(dest), { recursive: true })
    copyFileSync(join(bare, path), dest)
  }
  try {
    local('init', '--quiet', '--bare')
    const head = git('rev-parse', '--symbolic-full-name', 'HEAD')
    const destination = head === 'HEAD' ? local('symbolic-ref', 'HEAD') : head
    local('symbolic-ref', 'HEAD', destination)
    local('fetch', '--quiet', '--no-tags', root, commit + ':' + destination)
    if (local('rev-parse', 'HEAD') !== commit) throw new Error('Git mirror did not match HEAD')
    const refs = ['HEAD', destination]
    if (git('tag', '--points-at', commit).split('\n').includes(tag)) {
      // Fetch the tag object itself to retain its annotation and any signature.
      const ref = 'refs/tags/' + tag
      local('fetch', '--quiet', '--no-tags', root, ref + ':' + ref)
      if (local('rev-parse', ref + '^{commit}') !== commit) {
        throw new Error('Release tag moved during packaging.')
      }
      refs.push(ref)
    }
    local('bundle', 'create', join(dist, 'duesday.bundle'), ...refs)
    local('repack', '-adq')
    local('update-server-info')
    for (const path of [...refs, 'info/refs', 'objects/info/packs']) {
      if (existsSync(join(bare, path))) copy(path)
    }
    for (const name of readdirSync(join(bare, 'objects/pack'))) {
      if (/^pack-[a-f0-9]+\.(pack|idx)$/.test(name)) copy('objects/pack/' + name)
    }
  } finally {
    rmSync(bare, { recursive: true })
  }
}

const sizes = {}
if (!draft) {
  git(
    'archive',
    '--format=zip',
    '--prefix=duesday/',
    '--output=' + join(dist, 'duesday-source.zip'),
    commit,
  )
  repository()
  const sums = []
  for (const name of [
    'duesday-source.zip',
    'duesday.bundle',
    'duesday-calendar-' + version + '.tgz',
    'duesday.html',
    'duesday.mp4',
  ]) {
    const path = join(dist, name)
    sizes[name] = statSync(path).size
    sums.push(createHash('sha256').update(readFileSync(path)).digest('hex') + '  ' + name)
  }
  writeFileSync(join(dist, 'SHA256SUMS.txt'), sums.join('\n') + '\n')
}
writeFileSync(join(site, 'files.json'), JSON.stringify({ files, commit, sizes }))
const licenses = [readFileSync(join(dist, 'licenses.txt'), 'utf8')]
for (const name of ['highlight.js', 'marked', 'dompurify']) {
  licenses.push(name + '\n\n' + readFileSync(join(root, 'node_modules', name, 'LICENSE'), 'utf8'))
}
writeFileSync(join(site, 'licenses.txt'), licenses.join('\n\n'))
console.log(
  draft
    ? 'Local source browser draft, without release artifacts.'
    : 'Packaged ' + commit + ' for static hosting.',
)
