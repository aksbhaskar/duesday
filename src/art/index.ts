export { drawRings } from './rings'

// Original vector drawings to identify services. Brand names and marks
// belong to their respective owners. Nothing is fetched at runtime.
const outline = 'M50 0C95 0 100 5 100 50S95 100 50 100 0 95 0 50 5 0 50 0Z'

function tile(color: string, mark: string): string {
  const edge =
    color === 'white'
      ? ' transform="translate(1 1) scale(.98)" stroke="#efefef" stroke-width="2"'
      : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 100 100">
    <path d="${outline}" fill="${color}"${edge}/>${mark}
  </svg>`
}

const services: Record<string, [name: string, tilt: number, svg: string]> = {
  notion: [
    'Notion',
    -7.6,
    tile(
      'white',
      `
    <path fill="#151515" fill-rule="evenodd" d="M13 24Q13 21 16 21L69 16Q71 16 73 17L85 26Q87 27 87 30V76Q87 79 84 79L31 84Q29 84 27 82L15 72Q13 71 13 68ZM23 24L31 31 79 26 70 20ZM32.5 35V80L83 75V30Z"/>
    <path fill="#151515" d="M38 40L51 39 67 61V41L63 40V37L76 36V39L72 40V72L65 73 47 48V70L52 70V73L38 74V72L42 70V44L38 43Z"/>`,
    ),
  ],
  'google-one': [
    'Google One',
    7.8,
    tile(
      'white',
      `
    <path d="M34 38L55 21" fill="none" stroke="#ea4335" stroke-linecap="round" stroke-width="15"/>
    <path fill="#4285f4" d="M47.5 54h15v24a7.5 7.5 0 0 1-15 0Z"/>
    <path fill="#34a853" d="M47.5 41h15v16h-15Z"/>
    <path fill="#fbbc04" d="M47.5 43V21a7.5 7.5 0 0 1 15 0v22Z"/>`,
    ),
  ],
  spotify: [
    'Spotify',
    -7.2,
    tile(
      '#151515',
      `
    <circle cx="50" cy="50" r="37.5" fill="#1ed760"/>
    <g fill="none" stroke="#101010" stroke-linecap="round">
      <path stroke-width="6.3" d="M25 39C39 33.25 61 35 74.5 43"/>
      <path stroke-width="5.2" d="M29 51C42 46 58 48 70 55"/>
      <path stroke-width="4.3" d="M32 61.5Q51 56 66 65.5"/>
    </g>`,
    ),
  ],
  figma: [
    'Figma',
    7.2,
    tile(
      '#1e1e1e',
      `
    <path fill="#f24e1e" d="M50 12.5H37.5a12.5 12.5 0 1 0 0 25H50Z"/>
    <path fill="#ff7262" d="M50 12.5H62.5a12.5 12.5 0 1 1 0 25H50Z"/>
    <path fill="#a259ff" d="M50 37.5H37.5a12.5 12.5 0 1 0 0 25H50Z"/>
    <circle cx="62.5" cy="50" r="12.5" fill="#1abcfe"/>
    <path fill="#0acf83" d="M50 62.5H37.5A12.5 12.5 0 1 0 50 75Z"/>`,
    ),
  ],
  dropbox: [
    'Dropbox',
    -5.9,
    tile(
      '#0861ff',
      `
    <path fill="white" d="M12.5 30l18.75-12.5L50 30 31.25 42.5ZM50 30l18.75-12.5L87.5 30 68.75 42.5ZM12.5 55l18.75-12.5L50 55 31.25 67.5ZM50 55l18.75-12.5L87.5 55 68.75 67.5ZM31.25 71L50 58.5 68.75 71 50 83.5Z"/>`,
    ),
  ],
  netflix: [
    'Netflix',
    5.1,
    tile(
      '#111',
      `
    <linearGradient id="fold" x1=".16" y1=".72" x2=".84" y2=".28">
      <stop stop-color="#b40612"/><stop offset=".5" stop-color="#73040b"/><stop offset="1" stop-color="#b40612"/>
    </linearGradient>
    <path fill="url(#fold)" d="M30 82V17H44V80ZM56 17H70V82L56 80Z"/>
    <path fill="#f30617" d="M30 17H44L70 82L56 80Z"/>`,
    ),
  ],
  'apple-music': [
    'Apple Music',
    -6,
    tile(
      'url(#red)',
      `
    <linearGradient id="red" x2="0" y2="1"><stop stop-color="#ff6573"/><stop offset="1" stop-color="#fa233b"/></linearGradient>
    <path fill="white" d="M37 32Q37 29 40 28L72 21Q76 20 76 24V64C76 73 58 78 56 69S63 59 70 57V37L43 43V71C43 81 23 86 22 76S33 65 37 64Z"/>`,
    ),
  ],
  youtube: [
    'YouTube',
    6,
    tile(
      'white',
      `
    <rect x="13" y="24" width="74" height="52" rx="13" fill="#ff0033"/>
    <path fill="white" d="M43 38L63 50 43 62Z"/>`,
    ),
  ],
  slack: [
    'Slack',
    -7,
    tile(
      'white',
      `
    <g fill="#36c5f0"><rect x="16" y="35" width="32" height="13" rx="6.5"/><path d="M48 31H41.5A6.5 6.5 0 1 1 48 24.5Z"/></g>
    <g fill="#2eb67d" transform="rotate(90 50 50)"><rect x="16" y="35" width="32" height="13" rx="6.5"/><path d="M48 31H41.5A6.5 6.5 0 1 1 48 24.5Z"/></g>
    <g fill="#ecb22e" transform="rotate(180 50 50)"><rect x="16" y="35" width="32" height="13" rx="6.5"/><path d="M48 31H41.5A6.5 6.5 0 1 1 48 24.5Z"/></g>
    <g fill="#e01e5a" transform="rotate(270 50 50)"><rect x="16" y="35" width="32" height="13" rx="6.5"/><path d="M48 31H41.5A6.5 6.5 0 1 1 48 24.5Z"/></g>`,
    ),
  ],
  adobe: [
    'Adobe',
    6,
    tile(
      '#ed1000',
      `
    <path fill="white" d="M17 21H42L17 79ZM58 21H83V79ZM50 42L65 79H55L50 67H39Z"/>`,
    ),
  ],
  github: [
    'GitHub',
    -5,
    tile(
      '#17181b',
      `
    <path fill="white" d="M50 13A37 37 0 0 0 38 85Q41 86 41 83V76C30 78 28 74 26 70Q25 67 21 65Q19 63 23 63Q28 63 31 69Q34 73 41 71Q41 67 44 65C32 64 25 60 25 47Q25 40 30 35Q28 30 31 24Q35 24 43 29Q50 27 58 29Q66 24 70 24Q73 30 71 35Q76 40 76 47C76 60 69 64 57 65Q61 68 60 75V83Q60 86 63 85A37 37 0 0 0 50 13Z"/>`,
    ),
  ],
  prime: [
    'Prime Video',
    7,
    tile(
      'url(#blue)',
      `
    <linearGradient id="blue" x2="0" y2="1"><stop stop-color="#00a8e1"/><stop offset="1" stop-color="#0075e0"/></linearGradient>
    <path fill="white" d="M38 24Q38 18 43 21L70 37Q75 40 70 43L43 59Q38 62 38 56Z"/>
    <path fill="white" d="M14 62Q45 81 76 65Q79 64 78 67C64 82 33 83 13 64Q11 61 14 62ZM69 61Q76 57 85 60Q86 68 80 74L81 64Q81 62 69 62Z"/>`,
    ),
  ],
  icloud: [
    'iCloud+',
    -7,
    tile(
      'white',
      `
    <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#65ccff"/><stop offset="1" stop-color="#106eff"/></linearGradient>
    <path fill="url(#sky)" d="M27 74A16 16 0 0 1 23 42A15 15 0 0 1 39 32A21 21 0 0 1 76 45A15 15 0 0 1 73 74Z"/>`,
    ),
  ],
  hulu: [
    'Hulu',
    5,
    tile(
      '#101418',
      `
    <path fill="#1ce783" d="M12 34H19V45Q30 41 31 50V66H24V53Q24 49 19 51V66H12ZM35 44H42V57Q42 61 47 59V44H54V66H41Q35 66 35 60ZM58 34H65V66H58ZM69 44H76V57Q76 61 81 59V44H88V66H75Q69 66 69 60Z"/>`,
    ),
  ],
  microsoft: [
    'Microsoft 365',
    -6,
    tile(
      'white',
      `
    <path fill="#f25022" d="M18 18H48V48H18Z"/><path fill="#7fba00" d="M52 18H82V48H52Z"/>
    <path fill="#00a4ef" d="M18 52H48V82H18Z"/><path fill="#ffb900" d="M52 52H82V82H52Z"/>`,
    ),
  ],
  discord: [
    'Discord',
    6,
    tile(
      '#5865f2',
      `
    <path fill="white" d="M27 28Q34 25 42 24L44 29Q50 28 56 29L58 24Q66 25 73 28Q86 47 85 66Q77 73 67 76L63 69L70 65L68 64Q50 73 32 64L30 65L37 69L33 76Q23 73 15 66Q14 47 27 28Z"/>
    <g fill="#5865f2"><ellipse cx="38" cy="52" rx="6.2" ry="7.2"/><ellipse cx="62" cy="52" rx="6.2" ry="7.2"/></g>`,
    ),
  ],
}

const entries = Object.entries(services)
export const brands: Record<string, string> = Object.fromEntries(
  entries.map(([id, [name]]) => [id, name]),
)
export const tilts: Record<string, number> = Object.fromEntries(
  entries.map(([id, [, angle]]) => [id, angle]),
)
export const icons: Record<string, string> = Object.fromEntries(
  entries.map(([id, [, , svg]]) => [id, svg]),
)
