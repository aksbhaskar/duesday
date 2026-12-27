# Duesday

A subscription calendar with a paper page you can pull over the rings, pause halfway, and turn back. Built with React, TypeScript, and Canvas 2D.

[Component guide](docs/component.md) · [Demo video](docs/duesday.mp4) · [Contributing](CONTRIBUTING.md) · [MIT license](LICENSE)

<p align="center">
  <img src="docs/duesday.webp" width="480" height="480" alt="December’s calendar curls over the rings to reveal January and its six renewals.">
</p>

## Run locally

From the project folder, use Node.js 24 and npm. Node.js 22.13 or later on the 22.x line and Node.js 26 or newer also work.

```sh
npm ci
npm run dev
```

Open the local address Vite prints. The app needs no server-side account, database or API key. Fonts and artwork ship with it. Press **R** to replay the five-second demo.

## Try it

The sample opens on **December 17, 2026**. Two bills have passed, so the four upcoming charges total **$58.97**. Drag the page up or left, or tap the right arrow. January has six renewals totaling **$73.96**. Scroll through the list and watch the matching stickers lift from the page.

- **Use your own dates.** Tap the top-left arrow and choose **Open my calendar**. This starts an empty calendar using your local date. The sample stays separate.
- **Add or review a bill.** Tap any day, sticker, or list entry. Pick a service icon or a colored monogram. A second bill can share the same day.
- **Find a subscription.** Open **Manage subscriptions → All subscriptions** and search by name, including bills that fall outside the selected month.
- **Check totals.** Tap the amount for the monthly breakdown and an interactive year chart. Tap a column to turn to that month.
- **Take your data with you.** Open **Manage subscriptions → Export & backup** for a JSON backup or 12 months of unpaid renewals in an iCalendar file. Choose a reminder before export.

Run `npm run build` and open `dist/duesday.html` for a standalone copy. When served over HTTPS or localhost, the web app caches its interface after the first successful load.

### Move an existing calendar

Browsers keep separate storage for different web addresses and may do the same for different local files. Before moving, open the old copy and choose **Manage subscriptions → Export & backup → Download backup**. Open the matching calendar in Duesday and choose **Export & backup → Restore from backup**. Repeat for each calendar you want to keep. Restore the JSON file only when you are ready to replace the selected calendar.

## Use the calendar in a React 19 app

Run `npm run build:component` in this project. Copy `dist/duesday-calendar-1.1.2.tgz` into the project where you want to use the calendar and run the following there.

```sh
npm install ./duesday-calendar-1.1.2.tgz
```

```tsx
import {useState} from 'react'
import {PaperCalendar} from 'duesday-calendar'
import 'duesday-calendar/style.css'

export function Calendar() {
  const [month, setMonth] = useState('2026-12')
  const [day, setDay] = useState('')
  return (
    <div style={{maxWidth: 380, marginTop: 180}}>
      <PaperCalendar
        month={month}
        today="2026-12-17"
        events={view => [
          {date: view+'-18', icon:'spotify', name:'Spotify'},
          {date: view+'-21', icon:'iris', name:'Studio'},
        ]}
        onMonthChange={setMonth}
        onDate={setDay}
      />
      <p aria-live="polite">{day}</p>
    </div>
  )
}
```

The [component guide](docs/component.md) covers custom artwork, imperative controls, and the standalone `duesday-calendar/paper` and `duesday-calendar/core` entry points. The tarball comes directly from this project. You can build your own with `npm run build:component`.

## Controls

| Action | Pointer or touch | Keyboard |
| --- | --- | --- |
| Next month | Drag up or left, or tap the right arrow | Page Down or Right outside the dates |
| Previous month | Drag down or right, or tap the left arrow | Page Up or Left outside the dates |
| Navigate dates | Tap a day | Tab into the grid, then arrows, Home or End |
| Select | Tap a day, month, or payment | Enter or Space |
| Return to today | Month title → Go to today | T |
| Add a subscription | Tap an empty day | N |
| Help | Info button | ? |
| Replay | Info → Replay interaction | R |
| Close or return | Close or Back | Escape |

System reduced motion turns off automatic playback, animated month changes, sorting motion and sticker lifts. The replay remains available on request. Open `?frame=102` to inspect the fold at a fixed instant, or `?replay` to play the sequence once and return to the working app.

## How it works

- [Calendar layout](src/calendar/layout.ts) positions printed cells and keyboard-accessible HTML controls in one coordinate system. The stickers, numbers, and shadows are painted on an offscreen sheet.
- [Paper geometry](src/paper/geometry.ts) projects two curved edges at different rates. [The renderer](src/paper/index.ts) maps strips of the printed face between them, shades the reverse, and switches which parts cover the binding. The same function draws a drag, a reverse turn, or a replay frame.
- [Gesture handling](src/calendar/useTurn.ts) measures distance and release velocity. Small pulls settle back and rapid taps accelerate the current turn before advancing.
- [The billing engine](src/core/ledger.ts) derives each bill from its original start date. A renewal anchored to January 31 moves to the last day of February and returns to March 31.
- [The replay](src/app/replay.ts) drives the live calendar on a five-second timeline. The same renderer produces the [demo recording](docs/duesday.mp4).

## Data and limits

Duesday stores the two calendars in this browser's local storage. It has no sign-in, analytics, bank integration, or background billing. Browser storage can be cleared and private browsing can discard it. Make a JSON backup before switching devices, clearing site data, or replacing a calendar. Notes are plain text and are included in backups. Keep sensitive payment credentials out of them.

- A calendar uses one currency with two decimal places. Changing the label leaves the numeric prices unchanged.
- Billing can be weekly, monthly, quarterly, yearly, or one-time. An optional end date is inclusive. Changes to a schedule apply to all its occurrences.
- If a bill already marked paid moves to a different day in the same billing month, Duesday moves the paid mark when the match is unambiguous. It asks before clearing marks that no longer fit the schedule.
- Dates before today count as paid automatically. You can mark a current or future bill paid and undo that choice. This is a forecast. Removing an entry does not cancel a real service.
- Changes in another tab refresh both calendars. A pending restore stops if its target has changed. If browser storage is unavailable or full, changes remain in memory and a warning prompts you to download a backup.
- A calendar holds up to 250 subscriptions. Each price is stored in integer hundredths up to 999,999.99.
- The iCalendar export is a snapshot. Your calendar app decides how to handle reminders and duplicate imports. Private notes stay out of the export.

## Build and test

```sh
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
npm run build
npm run test:offline
npm run preview
```

`npm run build` creates a static site in `dist/` and a self-contained `dist/duesday.html`. Serve the directory over HTTPS for installation and service worker support. Paths work under a subdirectory. [Contributing](CONTRIBUTING.md) explains the cross-browser suite, release packaging and how to regenerate the demo with FFmpeg.

## License

Duesday's code is available under the [MIT License](LICENSE). Inter is bundled under the SIL Open Font License. React and its runtime dependencies retain their MIT notices. The build includes `licenses.txt`. Product names and marks identify the example services and belong to their respective owners. No endorsement is implied.
