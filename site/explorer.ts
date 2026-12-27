import { marked } from 'marked'
import DOMPurify from 'dompurify'
import hljs from 'highlight.js/lib/core'
import ts from 'highlight.js/lib/languages/typescript'
import js from 'highlight.js/lib/languages/javascript'
import css from 'highlight.js/lib/languages/css'
import json from 'highlight.js/lib/languages/json'
import xml from 'highlight.js/lib/languages/xml'
import bash from 'highlight.js/lib/languages/bash'

hljs.registerLanguage('typescript', ts)
hljs.registerLanguage('javascript', js)
hljs.registerLanguage('css', css)
hljs.registerLanguage('json', json)
hljs.registerLanguage('xml', xml)
hljs.registerLanguage('bash', bash)

type Release = {
  commit: string
  files: Record<string, { text?: string; url?: string; size: number }>
  sizes: Record<string, number>
}

function bytes(size: number) {
  if (size < 1024) return size + ' B'
  if (size < 1024 * 1024) return (size / 1024).toFixed(1) + ' KB'
  return (size / 1024 / 1024).toFixed(1) + ' MB'
}
const one = <T extends HTMLElement = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector)!
const link = (path: string) => '#file=' + encodeURIComponent(path).replaceAll('%2F', '/')
const extension = (path: string) => path.split('.').at(-1)!
const make = <K extends keyof HTMLElementTagNameMap>(name: K, content = '') => {
  const el = document.createElement(name)
  el.textContent = content
  return el
}
const language: Record<string, string> = {
  ts: 'typescript',
  tsx: 'typescript',
  mjs: 'javascript',
  js: 'javascript',
  css: 'css',
  json: 'json',
  html: 'xml',
  svg: 'xml',
  webmanifest: 'json',
  prettierrc: 'json',
}
function renderCode(code: string, lang?: string) {
  const raw = make('code', code)
  if (lang && hljs.getLanguage(lang)) {
    raw.className = 'language-' + lang
    hljs.highlightElement(raw)
  }
  const block = make('pre')
  const lines = make(
    'span',
    Array.from({ length: code.trimEnd().split('\n').length }, (_, i) => i + 1).join('\n'),
  )
  lines.className = 'line-numbers'
  lines.setAttribute('aria-hidden', 'true')
  block.append(lines, raw)
  return block
}
function renderArticle(text: string, path: string, files: Release['files']) {
  const article = make('article')
  // Markdown comes only from this repository. Sanitize it before insertion
  // and keep internal links inside the source browser.
  article.innerHTML = DOMPurify.sanitize(marked.parse(text, { async: false }), {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['style', 'form', 'input', 'button'],
    FORBID_ATTR: ['style'],
  })
  const fileFor = (url: string) => {
    const origin = location.origin
    const local = new URL(url, origin + '/' + path)
    if (local.origin === origin) return decodeURIComponent(local.pathname.slice(1))
  }
  for (const a of article.querySelectorAll<HTMLAnchorElement>('a[href]')) {
    const local = fileFor(a.getAttribute('href')!)
    if (local && Object.hasOwn(files, local)) a.href = link(local)
    else if (a.origin !== location.origin) {
      a.rel = 'noreferrer'
      a.target = '_blank'
    }
  }
  for (const img of article.querySelectorAll('img')) {
    const local = fileFor(img.getAttribute('src') ?? '')
    const asset = local && files[local]?.url
    if (asset) img.src = asset
    else img.remove()
  }
  for (const code of article.querySelectorAll<HTMLElement>('pre code')) {
    const lang = code.className.replace('language-', '')
    if (hljs.getLanguage(lang)) hljs.highlightElement(code)
  }
  return article
}
function artwork(url: string, path: string) {
  const node = make('div')
  node.className = 'media'
  if (path.endsWith('.mp4')) {
    const video = make('video')
    video.src = url
    video.controls = true
    video.playsInline = true
    video.loop = true
    video.muted = true
    node.append(video)
  } else {
    const img = make('img')
    img.src = url
    img.alt = path
    node.append(img)
  }
  return node
}

export async function explore(copy: (text: string) => Promise<void>) {
  const response = await fetch('./files.json')
  if (!response.ok) throw new Error('No release available')
  const { commit, files, sizes } = (await response.json()) as Release
  const paths = Object.keys(files)
  one('#revision').textContent = paths.length + ' files  /  ' + commit.slice(0, 8)
  if (commit === 'draft') {
    one('.get-code').hidden = true
    one('.actions .primary').hidden = true
    one('.downloads').hidden = true
  }
  for (const a of document.querySelectorAll<HTMLAnchorElement>('#artifacts a')) {
    const name = new URL(a.href).pathname.split('/').at(-1)!
    const mark = make('small', sizes[name] ? bytes(sizes[name]) : 'SHA-256')
    a.append(mark, one('#download-file svg').cloneNode(true))
  }

  const tree = one('#tree')
  const choose = one<HTMLSelectElement>('#choose-file')
  const find = one<HTMLInputElement>('#find-file')
  const content = one('.file-body')
  const mode = one<HTMLButtonElement>('#view-mode')
  const fileCopy = one<HTMLButtonElement>('#copy-code')
  const download = one<HTMLAnchorElement>('#download-file')
  const heading = one('#file-path')
  let path = 'README.md'
  let raw = false
  let blob = ''
  const expanded = new Set(['src', 'src/calendar'])

  for (const name of paths) {
    const option = make('option', name)
    option.value = name
    choose.append(option)
  }
  function buildTree() {
    const fragment = make('div')
    const search = find.value.toLowerCase().trim()
    const filtered = paths.filter((name) => name.toLowerCase().includes(search))
    const dirs = new Map<string, HTMLElement>([['', fragment]])
    for (const name of filtered) {
      const nodes = name.split('/')
      const base = nodes.pop()!
      let dir = ''
      for (const node of nodes) {
        const parent = dirs.get(dir)!
        dir = dir ? dir + '/' + node : node
        if (dirs.has(dir)) continue
        const folder = make('details')
        const current = dir
        folder.open = !!search || expanded.has(dir) || path.startsWith(dir + '/')
        folder.addEventListener('toggle', () => {
          if (search || !folder.isConnected) return
          if (folder.open) expanded.add(current)
          else expanded.delete(current)
        })
        folder.append(make('summary', node))
        parent.append(folder)
        dirs.set(dir, folder)
      }
      const a = make('a', base)
      a.href = link(name)
      a.title = name
      a.dataset.file = name
      if (name === path) a.setAttribute('aria-current', 'page')
      dirs.get(dir)!.append(a)
    }
    if (!filtered.length) fragment.append(make('p', 'No matching files'))
    tree.replaceChildren(fragment)
  }
  function display() {
    const file = files[path]
    heading.textContent = heading.title = path
    choose.value = path
    const doc = path.endsWith('.md')
    mode.hidden = !doc
    mode.textContent = raw ? 'Preview' : 'Raw'
    fileCopy.hidden = file.text === undefined
    if (blob) URL.revokeObjectURL(blob)
    blob = ''
    if (file.text !== undefined) {
      blob = URL.createObjectURL(new Blob([file.text], { type: 'text/plain;charset=utf-8' }))
      download.href = blob
      content.replaceChildren(
        doc && !raw
          ? renderArticle(file.text, path, files)
          : renderCode(file.text, language[extension(path)]),
      )
    } else {
      download.href = file.url!
      content.replaceChildren(artwork(file.url!, path))
    }
    download.download = path.split('/').at(-1)!
    content.scrollTo(0, 0)
  }
  function navigate() {
    const hash = location.hash
    if (hash && !hash.startsWith('#file=')) return
    let next = ''
    try {
      next = decodeURIComponent(hash.slice(6))
    } catch {
      next = ''
    }
    path = Object.hasOwn(files, next) ? next : 'README.md'
    raw = false
    if (!path.toLowerCase().includes(find.value.toLowerCase())) find.value = ''
    buildTree()
    display()
    if (hash) {
      const section = one('#files')
      const bounds = section.getBoundingClientRect()
      if (bounds.top < -16 || bounds.top > 90) section.scrollIntoView({ block: 'start' })
      const current = tree.querySelector('a[aria-current]')
      if (current) {
        const bounds = current.getBoundingClientRect()
        const box = tree.getBoundingClientRect()
        if (bounds.top < box.top || bounds.bottom > box.bottom)
          tree.scrollTop += bounds.top - box.top - 60
      }
    }
  }

  fileCopy.addEventListener('click', () => copy(files[path].text!))
  mode.addEventListener('click', () => {
    raw = !raw
    display()
  })
  choose.addEventListener('change', () => {
    location.hash = link(choose.value)
  })
  find.addEventListener('input', buildTree)
  find.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') tree.querySelector('a')?.click()
  })
  document.addEventListener('keydown', (e) => {
    if (
      e.key === '/' &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.altKey &&
      document.activeElement !== find &&
      find.offsetWidth
    ) {
      e.preventDefault()
      find.focus()
      find.select()
    }
  })
  window.addEventListener('hashchange', navigate)
  if (location.hash && !location.hash.startsWith('#file=')) {
    buildTree()
    display()
  } else navigate()
}
