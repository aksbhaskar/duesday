# Duesday Calendar

A controlled React 19 calendar with a bidirectional page curl. It accepts your dates and artwork. The optional scheduling engine and Canvas renderer work independently of React.

## Install

The calendar component requires React 19. The standalone paper renderer and billing engine have no React dependency.

Build the package from the source folder with `npm ci` and `npm run build:component`. Copy the archive from `dist/` into your app folder and install it there.

```sh
npm install ./duesday-calendar-1.1.2.tgz
```

## A controlled calendar

```tsx
'use client'

import {useState} from 'react'
import {PaperCalendar, type CalendarMark} from 'duesday-calendar'
import 'duesday-calendar/style.css'

const marks: CalendarMark[] = [
  {date:'2026-12-02', name:'Notion', icon:'notion', paid:true},
  {date:'2026-12-18', name:'Spotify', icon:'spotify'},
  {date:'2027-01-05', name:'Gym', icon:'lake'},
]

export default function Schedule() {
  const [month, setMonth] = useState('2026-12')
  const [selected, setSelected] = useState('')

  return (
    <div style={{width:'min(100%, 380px)', margin:'180px auto 0'}}>
      <PaperCalendar
        month={month}
        today="2026-12-17"
        events={view => marks.filter(mark => mark.date.startsWith(view))}
        onMonthChange={setMonth}
        onDate={setSelected}
      />
      <p aria-live="polite">{selected}</p>
    </div>
  )
}
```

The component fills the parent width at a 380 × 340 aspect ratio. Leave room for the sheet to rise about half the width of the calendar above the binding. An ancestor with `overflow: hidden` may crop it. The face and metal loops are drawn on Canvas. Real HTML buttons provide keyboard, pointer, and screen reader access.

| Prop | Meaning |
| --- | --- |
| `month` | Controlled month in `YYYY-MM` form. The supported range for paging is February 0001 through November 9999. |
| `today` | Local civil date to highlight, in `YYYY-MM-DD` form. |
| `events(view)` | Synchronous function providing an array of marks for the requested month. It can be called for the facing page during a turn. Memoize it for frequently updating parents. |
| `onMonthChange(view)` | Commit a completed turn by updating the month state. A canceled drag leaves it unchanged. |
| `onDate(date)` | Open or edit the selected date. Adjacent dates change the month. |
| `onChooseMonth?` | Add an action to the printed month heading. |
| `firstDay?` | Use `1` for Monday, the default, or `0` for Sunday. |
| `ref?` | A React ref to `CalendarHandle` with `step(1)`, `step(-1)`, `goTo('2027-03')` and `lift('2027-03-12')`. |
| `preview?` | Supply `{to: '2027-01', progress: 0.5}` to render a turn at a specific instant. Values range from zero to one. |
| `pressed?`, `highlights?` | Opacity of the next button's press effect and sticker lift intensities keyed by date. Used by the replay. |

## Stickers

Each mark has a `date`, a `name` for the accessible label, and an `icon`. The date gets a check when all its marks have `paid: true`. The exported `brands` record lists built-in service IDs. Keys in `colors` draw a monogram in the chosen color. An unknown ID falls back to graphite. Several marks on one day are stacked, with a count for groups of three or more.

For your own artwork, include an already decoded `image` on the mark. Supply an `HTMLImageElement`, `HTMLCanvasElement` or `ImageBitmap` that you control. Use same-origin or CORS-enabled images if you need to export pixels. The calendar does not fetch arbitrary icon IDs.

The component loads the local font and illustrations on mount. For an immediate first paint, import the stylesheet and `await prepareCalendar()` in the browser before rendering. The font and illustrations are bundled. No CDN connection is needed.

## Input

Drag up or left for the next page and down or right for the previous page. A short, slow drag returns the sheet to its starting position. Tab into the dates and use arrow keys to move by day or week, Home and End to reach the edges of a row, and Enter or Space to select a date. The component respects reduced motion.

## Use the renderer alone

```ts
import {drawCurl, drawRings} from 'duesday-calendar/paper'

// Place a flat destination sheet behind this transparent overlay.
// Print the moving sheet on a 380 × 340 canvas at any integer density.
const overlay = document.createElement('canvas')
overlay.width = 432 * 2
overlay.height = 590 * 2
const ctx = overlay.getContext('2d')!

export function paint(face: HTMLCanvasElement, progress: number) {
  drawCurl(ctx, face, progress, drawRings)
}
```

Align the destination page at (26, 220) in the overlay's logical coordinate system. Paint from 0 to 1 to turn away, or from 1 to 0 to bring the page back. Import `turnDuration` from `duesday-calendar/paper` for the app's timing, about 783 ms. The renderer clears only its overlay.

## Use the billing engine alone

```ts
import {chargesForMonth, demoLedger, formatMoney} from 'duesday-calendar/core'

const ledger = demoLedger()
const due = chargesForMonth(ledger, '2026-12', '2026-12-17')
  .filter(charge => !charge.paid)
  .reduce((sum, charge) => sum + charge.subscription.cents, 0)
console.log(formatMoney(due, ledger.currency)) // $58.97
```

The core has no DOM dependency. It also exports `calendarICS`, `parseLedger`, `serializeLedger` and date utilities. A ledger stores integer hundredths and uses one two-decimal currency. Dates before the supplied current date are treated as paid.

## License

Duesday code is available under MIT. Inter is distributed under the SIL Open Font License in `Inter-OFL.txt`. Product names and marks belong to their respective owners.
