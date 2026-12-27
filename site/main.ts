import { showcase } from './showcase'
import { version } from '../package.json'
import './style.css'

const one = <T extends HTMLElement = HTMLElement>(q: string) => document.querySelector<T>(q)!
const notice = one('#notice')
let hide = 0
function notify(message: string) {
  clearTimeout(hide)
  notice.textContent = message
  hide = window.setTimeout(() => {
    notice.textContent = ''
  }, 2000)
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    notify('Copied to clipboard')
  } catch {
    // A restricted clipboard can still accept a manual copy.
    const temp = document.createElement('textarea')
    temp.value = text
    document.body.append(temp)
    temp.select()
    const ok = document.execCommand('copy')
    temp.remove()
    notify(ok ? 'Copied to clipboard' : 'Select the text and copy it manually')
  }
}

const host = new URL('../', document.baseURI)
const tarball = one<HTMLAnchorElement>('#tarball')
const archive = `duesday-calendar-${version}.tgz`
tarball.href = new URL(archive, host).href
tarball.querySelector('code')!.textContent = archive
one('[data-version]').textContent = 'v' + version
const command = one('#command')
const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-command]')]
const select = (target: HTMLButtonElement) => {
  for (const button of buttons) button.setAttribute('aria-pressed', String(button === target))
  const git = target.dataset.command === 'git'
  const download = one<HTMLAnchorElement>('#command-file')
  download.textContent = git ? 'Download the Git bundle' : 'Download the React package'
  download.href = git ? new URL('duesday.bundle', host).href : tarball.href
  command.textContent = git ? 'git clone ./duesday.bundle duesday' : 'npm install ./' + archive
}
buttons.forEach((button) => button.addEventListener('click', () => select(button)))
select(buttons[0])
one('#copy-command').addEventListener('click', () => copy(command.textContent!))

void showcase()
void import('./explorer')
  .then(({ explore }) => explore(copy))
  .catch(() => {
    one('.file-body').textContent =
      'The file browser could not load. Download the source ZIP above to read every file.'
  })
