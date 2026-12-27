import { execFileSync } from 'node:child_process'
import {
  mkdirSync,
  mkdtempSync,
  copyFileSync,
  readFileSync,
  writeFileSync,
  existsSync,
  readdirSync,
  rmSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import react from '@vitejs/plugin-react'

// Build in an isolated folder so no application data, media, or bundled copy
// of React can end up in the installable component.
const root = fileURLToPath(new URL('..', import.meta.url))
const { version, license } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const dist = join(root, 'dist')
const stage = mkdtempSync(join(tmpdir(), 'duesday-calendar-'))
const dir = join(stage, 'package')
const types = join(dir, 'types')
const put = (path, content) => writeFileSync(join(dir, path), content)
mkdirSync(dist, { recursive: true })
const entries = { index: 'calendar', paper: 'paper', core: 'core' }
const manifest = {
  name: 'duesday-calendar',
  version,
  license,
  type: 'module',
  description: 'A keyboard-accessible paper calendar with a reversible, draggable page curl.',
  types: './types/calendar/index.d.ts',
  module: './index.js',
  main: './index.js',
  exports: {
    ...Object.fromEntries(
      Object.entries(entries).map(([entry, path]) => [
        entry === 'index' ? '.' : './' + entry,
        { types: './types/' + path + '/index.d.ts', import: './' + entry + '.js' },
      ]),
    ),
    './style.css': { types: './types/style.d.ts', default: './style.css' },
  },
  sideEffects: ['**/*.css'],
  peerDependencies: { react: '>=19.0.0' },
  peerDependenciesMeta: { react: { optional: true } },
}

await build({
  root,
  publicDir: false,
  configFile: false,
  plugins: [react()],
  build: {
    outDir: dir,
    emptyOutDir: false,
    target: 'es2022',
    minify: false,
    lib: {
      entry: Object.fromEntries(
        Object.entries(entries).map(([key, path]) => [key, join(root, 'src', path, 'index.ts')]),
      ),
      fileName: (_format, entry) => entry + '.js',
      formats: ['es'],
      cssFileName: 'style',
    },
    rolldownOptions: {
      external: ['react', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
      output: { banner: (chunk) => (chunk.name === 'index' ? '"use client";' : '') },
    },
  },
})

const run = (cmd, args, cwd = root) =>
  execFileSync(cmd, args, { cwd, stdio: 'inherit', shell: process.platform === 'win32' })
run('tsc', ['-p', 'tsconfig.component.json', '--outDir', types])

// Declarations remain usable in apps with either bundler or NodeNext module resolution.
for (const relative of readdirSync(types, { recursive: true })) {
  if (!relative.endsWith('.d.ts')) continue
  const file = join(types, relative)
  const source = readFileSync(file, 'utf8')
    .replace(/^import ['"][^'"]+\.css['"];?\s*$/gm, '')
    .replace(/(from ['"])(\.\.?\/[^'"]+)(['"])/g, (_, before, path, after) => {
      const isDirectory = existsSync(resolve(dirname(file), path, 'index.d.ts'))
      return before + path + (isDirectory ? '/index.js' : '.js') + after
    })
  writeFileSync(file, source)
}
// Side-effect imports also typecheck in projects without a global *.css shim.
put('types/style.d.ts', 'export {};\n')
put('package.json', JSON.stringify(manifest, null, 2) + '\n')
copyFileSync(join(root, 'LICENSE'), join(dir, 'LICENSE'))
copyFileSync(
  join(root, 'node_modules/@fontsource-variable/inter/LICENSE'),
  join(dir, 'Inter-OFL.txt'),
)
copyFileSync(join(root, 'docs/component.md'), join(dir, 'README.md'))
run('npm', ['pack', '--ignore-scripts', '--pack-destination', dist], dir)
rmSync(stage, { recursive: true })
