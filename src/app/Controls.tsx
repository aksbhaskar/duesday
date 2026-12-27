import { monogram, urls, type Mark } from '../calendar/marks'

const paths = {
  back: 'M15.5 3.3 7 12l8.5 8.7',
  next: 'M9 5l7 7-7 7',
  chevron: 'M5.5 9 12 15.5 18.5 9',
  check: 'M4 12.5 9.2 17 20 6',
  add: 'M12 4v16M4 12h16',
  close: 'M6 6l12 12M6 18 18 6',
  edit: 'm4 16 12-12a1.7 1.7 0 0 1 2.4 0L20 5.6A1.7 1.7 0 0 1 20 8L8 20l-5 1zM14 6l4 4',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v3a2.5 2.5 0 0 0 2.5 2.5h11A2.5 2.5 0 0 0 20 18v-3',
  upload: 'M12 15V3m-5 5 5-5 5 5M4 15v3a2.5 2.5 0 0 0 2.5 2.5h11A2.5 2.5 0 0 0 20 18v-3',
  reset: 'M4.5 9a8 8 0 1 1 .5 7M4 4v5.5h5.5',
  calendar:
    'M7 3v4m10-4v4M3 10h18M6 5h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3Z',
  list: 'M4 6h.1M4 12h.1M4 18h.1M9 6h11M9 12h11M9 18h11',
  play: 'M6 5a1.6 1.6 0 0 1 2.4-1.4l12 7a1.6 1.6 0 0 1 0 2.8l-12 7A1.6 1.6 0 0 1 6 19Z',
  external: 'M7 17 17 7M7 7h10v10',
  info: 'M21.8 12a9.8 9.8 0 1 1-19.6 0 9.8 9.8 0 1 1 19.6 0ZM11.5 11h1v5.7',
}
export type SymbolName = keyof typeof paths

export function Symbol({ name, size = 22 }: { name: SymbolName; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === 'chevron' ? 2.7 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={paths[name]} />
      {name === 'info' && <circle cx="12" cy="7.5" r="1.33" fill="currentColor" stroke="none" />}
    </svg>
  )
}

export function Tile({ item, size = 35 }: { item: Mark; size?: number }) {
  const src = urls.get(item.icon)
  if (src)
    return <img alt="" src={src} width={size} height={size} draggable={false} className="tile" />
  const { initial, color } = monogram(item)
  return (
    <span
      className="tile monogram"
      aria-hidden
      style={{ width: size, height: size, fontSize: size * 0.55, background: color }}
    >
      {initial}
    </span>
  )
}

export function StatusBar() {
  return (
    <div className="device-status" aria-hidden>
      <span>9:41</span>
      <svg width="85" height="16" viewBox="0 0 85 16" fill="currentColor">
        <rect x=".8" y="10" width="3.4" height="5.3" rx="1.2" />
        <rect x="6.4" y="7.2" width="3.4" height="8.1" rx="1.2" />
        <rect x="12" y="4.3" width="3.4" height="11" rx="1.2" />
        <rect x="17.6" y="1.2" width="3.4" height="14.1" rx="1.2" />
        <path d="M28.5 4.9Q37.6-3.1 47 4.9L44.75 7.1Q37.5 1.4 30.7 7.1ZM31.7 8.25Q37.5 3.22 43.7 8.25L41.52 10.45Q37.7 7.5 33.9 10.45ZM35 11.6Q37.6 9.4 40.4 11.6L37.7 14.65Z" />
        <rect
          x="56.5"
          y="1.7"
          width="25.5"
          height="12.8"
          fill="none"
          stroke="currentColor"
          strokeOpacity=".34"
          rx="3.7"
        />
        <rect x="58" y="3.15" width="22.5" height="9.9" rx="2.35" />
        <path opacity=".42" d="M83.1 6a2.4 2.4 0 0 1 0 4.2Z" />
      </svg>
    </div>
  )
}
