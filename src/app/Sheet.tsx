import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { Symbol } from './Controls'
import './sheet.css'

type Props = {
  title: string
  children: ReactNode
  onClose: () => void
  onBack?: () => void
}

export function Sheet({ title, children, onClose, onBack }: Props) {
  const dialog = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    heading.current?.focus({ preventScroll: true })
    dialog.current?.querySelector('.sheet-body')?.scrollTo(0, 0)
  }, [title])

  return (
    <div
      className="veil"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <section
        ref={dialog}
        className="sheet"
        role="dialog"
        aria-modal
        aria-labelledby="sheet-title"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            ;(onBack ?? onClose)()
          }
          if (e.key === 'Tab') {
            const stops = Array.from(
              dialog.current!.querySelectorAll<HTMLElement>(
                'button:not([disabled]),a[href],input:not([disabled]),select,textarea,[tabindex="0"]',
              ),
            ).filter((el) => el.offsetWidth > 0)
            const first = stops[0]
            const last = stops.at(-1)
            const current = document.activeElement
            if (
              current === heading.current ||
              (e.shiftKey ? current === first : current === last)
            ) {
              e.preventDefault()
              ;(e.shiftKey ? last : first)?.focus()
            }
          }
        }}
      >
        <header className="sheet-bar">
          {onBack ? (
            <button type="button" className="icon-button" aria-label="Back" onClick={onBack}>
              <Symbol name="back" size={19} />
            </button>
          ) : (
            <span />
          )}
          <h2 id="sheet-title" ref={heading} tabIndex={-1}>
            {title}
          </h2>
          <button type="button" className="icon-button" aria-label="Close" onClick={onClose}>
            <Symbol name="close" size={19} />
          </button>
        </header>
        <div className="sheet-body">{children}</div>
      </section>
    </div>
  )
}
