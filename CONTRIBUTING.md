# Contributing to Duesday

Open a pull request with a short description of what changed and how to verify it. For gesture or layout changes, include a screenshot or short recording. Keep personal calendar data out of examples.

## Set up a change

Use Node.js 24 and npm. Run `npm ci` from the repository root and `npm run dev` to start Vite. The main app needs no services or secrets.

- Keep date and billing rules in `src/core/`. Use ISO civil dates and integer hundredths. Cover month boundaries, leap years and different time zones.
- Keep the paper renderer independent of React. The `drawCurl` function must render any progress value directly, including reverse motion and skipped frames.
- Give every interactive canvas target an equivalent HTML control. Check keyboard navigation, focus return and reduced motion.
- Use demo data, synthetic fixtures, and artwork you are allowed to share. Keep real backups, payment records and private notes out of the repository.

## Check a change

```sh
npm run format
npm run typecheck
npm test
npx playwright install chromium
npm run test:e2e
npm run build
npm run test:offline
```

The browser suite starts a Vite server on port 3200 and runs both desktop and touch-sized Chromium. To include Firefox and mobile WebKit, install the additional engines and set `ALL_BROWSERS=1`.

```sh
npx playwright install chromium firefox webkit
ALL_BROWSERS=1 npm run test:e2e
```

The offline check opens the portable HTML as a local file with networking disabled, then verifies a cold start through the web service worker. Local files must be enabled in your test browser.

For visual changes, inspect several positions such as `?frame=0`, `?frame=90`, `?frame=102`, `?frame=111`, `?frame=135` and `?frame=299`. The supported range is 0–299. Try a short pull, reverse the sheet halfway through a longer drag, and check January's final rows.

## Rebuild the demo

Install FFmpeg with libx264 and libwebp, and the Chromium browser used by Playwright. Run `npm run build` followed by `npm run render:demo`. The script renders the calendar at 300 timestamps and writes `docs/duesday.mp4` and `docs/duesday.webp`. The runtime app never loads either file.

## Package a release

- `npm run build` makes only the app, its offline worker and the portable HTML.
- `npm run build:component` writes the React package tarball to `dist/`. It includes CSS, declarations, and the dependency-free paper and billing modules.
- `npm run build:source -- --draft` adds a local source browser after a normal build. It reads files tracked by Git. Use `npm run preview` and open `/source/`. Archive downloads require a full release.
- `npm run release` makes all artifacts in order. Use a clean Git checkout. The release includes the history reachable from HEAD, the tree at that commit, a Git bundle, the read-only HTTP Git mirror, release checksums, and the source browser. Tag the commit `v1.1.2` for version 1.1.2. The ZIP alone has no Git history.
- `npm run test:release` verifies every file in the source browser against a clean clone. It also checks both Git transports, all five SHA-256 checksums, playback controls, project search and the mobile documentation layout.

Review the complete tracked tree and reachable history before publishing a release from a fork. Serve the generated `dist/` at the site root with normal static file handling. The Git endpoint needs extensionless files, including `git/HEAD` and `git/info/refs`, served as-is.

When migrating a deployment that stored both calendars under a different local storage key, set `data-previous-library` on the `html` element in `index.html` to that key before building. Duesday reads it only if its own record is missing. The first successful edit saves both calendars in the current format without changing the older record.

Validate downloads with `sha256sum -c SHA256SUMS.txt` in a directory containing the five release files. Test the ZIP and the bundle in a new directory before sharing. No script in this project publishes to a package registry or hosting service.
