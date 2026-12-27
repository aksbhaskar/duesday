import { useLayoutEffect, useState, type ReactNode, type CSSProperties } from 'react'

function viewport() {
  return { width: window.innerWidth, height: window.innerHeight }
}

type Props = {
  children: ReactNode
  zoom?: number
  onStop?: () => void
}

export function Stage({ children, zoom, onStop }: Props) {
  const [{ width, height }, resize] = useState(viewport)
  useLayoutEffect(() => {
    const measure = () => resize(viewport())
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])
  const replay = zoom != null
  const wide = !replay && height < 570 && width / height > 1.4
  const full = !replay && !wide && width <= 560
  const scale = replay
    ? Math.min(height / 1080, width / 678)
    : wide
      ? Math.min(width / 866, height / 438)
      : full
        ? Math.min(width / 434, height / 708)
        : Math.min(Math.max(0.8, height / 1080), height / 964, 1.28, width / 500)
  const deviceHeight = wide ? 438 : full ? Math.max(708, height / scale) : 944
  const offset = Math.max(0, (height - deviceHeight * scale) / 2)
  const z = zoom ?? 0
  const screen = {
    height: deviceHeight,
    top: full ? 0 : offset + 21.45 * z * scale,
    transform: `scale(${scale * (1 + z * 0.5035)})`,
    '--compact': Math.min(1, Math.max(0, (944 - deviceHeight) / 214)),
    '--device-scale': scale,
  } as CSSProperties
  return (
    <div
      className={
        'stage' + (full ? ' full' : '') + (wide ? ' wide' : '') + (replay ? ' replay' : '')
      }
    >
      <div className="size" style={{ height: Math.max(height, scale * deviceHeight) }}>
        <div className={'device' + (scale < 0.72 ? ' compact-controls' : '')} style={screen}>
          {children}
        </div>
      </div>
      {replay && (
        <button aria-label="Exit replay" type="button" className="exit-replay" onClick={onStop} />
      )}
    </div>
  )
}
