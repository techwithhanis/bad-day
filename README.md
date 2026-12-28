# Bad Day

**See your website the way a user sees it on their worst day.** Cracked screen, blazing sun, one bar of signal, a bumpy bus and one free hand.

![A demo shop tested under eight bad conditions, scoring 49 out of 100](docs/before.png)

```bash
npx github:techwithhanis/bad-day
```

That opens the app. Type your site's address and press **Ruin it**.

It uses the Chrome or Edge you already have. The results stay on your computer, and there is no account, API key or AI. You need Node 20 or newer.

## What the app does

![The Bad Day app showing results for a demo shop](docs/app.png)

- **Scores your site** under eight bad conditions, with a picture of each.
- **Tells you the fix**, down to the exact text colour to use.
- **Lets you try it live.** Open your real site with a cracked screen or a shaking bus and use it yourself.
- **Remembers earlier tests** and shows what got better or worse.
- **Makes a picture** of the result to share.

![Live mode with a cracked screen, blazing sun, one free hand, no glasses and 3 a.m.](docs/live.png)

## The eight conditions

| Condition | What it measures | The score is |
|---|---|---|
| **Blazing sun** | Text contrast after daylight reflects off the glass | Share of text you can still read |
| **Bumpy bus** | 300 shaky taps aimed at every button | Share of taps that land |
| **One free hand** | Buttons in the top 35% of the first screen | Share a thumb can reach |
| **Cracked screen** | Fixed buttons stuck under a dead strip at the bottom | Share that still work |
| **One bar of signal** | Time until something appears at 400 kbit/s | 100 at 3 s, 0 at 15 s |
| **Old phone, 3% battery** | Time the page is frozen on a processor slowed 6× | 100 at 0.3 s, 0 at 4 s |
| **Forgot the glasses** | Text that gets cut off at double size | Share still visible |
| **3 a.m. in bed** | How bright the page is with dark mode on | 100 when dark, 0 when white |

The total is the plain average.

## Fixing it works

This is the same shop after changing its colours, button sizes, fixed bar and dark mode. Both pages are in [`demo/`](demo).

![The same shop after fixes, scoring 100 out of 100](docs/after.png)

## In the terminal

```bash
bad-day                             # open the app
bad-day your-site.com               # test one page
bad-day your-site.com --live crack  # use it yourself with one condition on
bad-day localhost:3000              # a local site
bad-day page.html                   # a file
bad-day your-site.com --only sun,bus
bad-day your-site.com --min 70      # fail the build below 70
bad-day your-site.com --out folder  # default: bad-day-report
bad-day your-site.com --wait 3000   # for pages that load late
```

The conditions are called `sun`, `bus`, `hand`, `crack`, `slow`, `old`, `glasses` and `night`.

You get `report.html`, `card.png` to share and `report.json` for scripts.

## In GitHub Actions

```yaml
- uses: actions/setup-node@v4
  with: { node-version: 22 }
- run: npx --yes github:techwithhanis/bad-day https://your-site.com --min 70
- uses: actions/upload-artifact@v4
  if: always()
  with: { name: bad-day, path: bad-day-report }
```

## What it cannot tell you

- These are simulations with fixed settings: a 390×844 phone, a 500-nit screen in 10,000 lux of daylight, and taps that miss by about 10 px. The settings are our choices and live in [`src/score.js`](src/score.js).
- Text on photos and gradients is not measured for sunlight. The report says how much was skipped.
- It tests one page as a visitor who is not signed in, including any cookie banner.
- A score of 100 is not proof of accessibility. Test with real people too.

## Contributing

Ideas for a ninth bad condition are welcome. Each one is a small object in [`src/run.js`](src/run.js). Run `npm install` and `npm test` before opening a pull request.

## Credits

Created by **[Shilpa Rani](https://github.com/techwithhanis)**, founder of **[Tech With Hanish](https://techwithhanish.com)**. Browser control by [Playwright](https://playwright.dev).

We turn ideas into web, desktop, Android and iOS apps. If your site had a bad day and you want help fixing it, [talk to us](https://techwithhanish.com).

[MIT licensed](LICENSE). You can use and change it freely. Keep the copyright notice when you share it.
