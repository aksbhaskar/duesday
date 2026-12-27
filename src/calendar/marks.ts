import { icons } from '../art'

export type Mark = { icon: string; name: string }

export const colors: Record<string, string> = {
  graphite: '#27272b',
  cherry: '#e23757',
  tangerine: '#e56b21',
  pine: '#0b876c',
  lake: '#1667d8',
  iris: '#7351d6',
}

// Only artwork from the local icon set is ever decoded. A custom service
// gets a monogram, even when its name comes from an imported backup.
export const marks = new Map<string, HTMLImageElement>()
export const urls = new Map(
  Object.entries(icons).map(([key, svg]) => [
    key,
    'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg),
  ]),
)

async function loadMarks() {
  return Promise.allSettled(
    Array.from(urls, async ([key, src]) => {
      const image = new Image()
      image.src = src
      await image.decode()
      marks.set(key, image)
    }),
  )
}

let ready = false
let preparing: Promise<void> | undefined

export const calendarReady = () => ready

/** Optional preload. The component also starts this on the first client mount. */
export function prepareCalendar(): Promise<void> {
  if (typeof document === 'undefined') return Promise.resolve()
  preparing ??= Promise.allSettled([
    loadMarks(),
    document.fonts?.load('500 16px "Duesday Inter"'),
  ]).then(() => {
    ready = true
  })
  return preparing
}

export function monogram({ icon, name }: Mark) {
  return {
    initial: Array.from(name.trim())[0]?.toLocaleUpperCase('en') || '·',
    color: Object.hasOwn(colors, icon) ? colors[icon] : colors.graphite,
  }
}
