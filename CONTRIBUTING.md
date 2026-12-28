# Contributing to Bad Day

Bug reports, fixes and new bad conditions are welcome. For a new condition, please open an issue first so we can agree on what it measures.

## Set up

```bash
git clone https://github.com/techwithhanis/bad-day
cd bad-day
npm install
npm test
npm start
```

You need Node 20 or newer, and Chrome or Edge. The Android app needs JDK 17 and the Android SDK, which come with Android Studio. The iPhone app needs a Mac with Xcode 16 or newer.

## How it fits together

All four versions share one screen and one way of scoring. Only the part that controls the browser differs.

| File | Job |
|---|---|
| `src/score.js` | The maths. No browser, fully unit tested |
| `src/page.js` | Functions that run inside the page being tested |
| `src/conditions.js` | The eight conditions |
| `src/spoil.js` | What live mode does to a page |
| `src/report.js` | Phone pictures, report and share picture |
| `src/ui.js` | The app's screen |
| `src/local.js` | Testing and saving inside a browser, for the extension and the phone apps |
| `src/playwright-driver.js`, `src/app.js`, `bin/` | The terminal version |
| `extension/driver.js` | The Chrome extension |
| `src/phone.js` | The part the Android and iPhone apps share |
| `android/app/src/main/` | The Android app |
| `ios/BadDay/` | The iPhone app |

## Add a condition

1. Add an object to `CONDITIONS` in `src/conditions.js`. Its `run` returns a `score` from 0 to 100, an `image`, one sentence in `says`, a list of `items` and a `fix`.
2. Draw it in `overlays` in `src/report.js`.
3. Add its live version to `src/spoil.js`.
4. Put any maths in `src/score.js` and test it.
5. If phones cannot do it, add its id to `skips` in `src/phone.js`.

A good condition measures something real, gives the same score each time and says how to fix the problem.

## Before you open a pull request

- `npm test` passes.
- To include the extension test, set `BAD_DAY_CHROMIUM` to a Chromium that can load extensions. `npx playwright-core install chromium` downloads one.
- Text in the app is plain English. Say what happened, then what to do.
- No new dependencies unless there is no sensible way around it.

By contributing you agree that your work is released under the [MIT licence](LICENSE).
