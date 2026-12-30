# Bad Day: test your website on a user's worst day

[![test](https://github.com/techwithhanis/bad-day/actions/workflows/test.yml/badge.svg)](https://github.com/techwithhanis/bad-day/actions/workflows/test.yml)
[![android](https://github.com/techwithhanis/bad-day/actions/workflows/android.yml/badge.svg)](https://github.com/techwithhanis/bad-day/actions/workflows/android.yml)
[![ios](https://github.com/techwithhanis/bad-day/actions/workflows/ios.yml/badge.svg)](https://github.com/techwithhanis/bad-day/actions/workflows/ios.yml)
[![MIT licence](https://img.shields.io/badge/licence-MIT-14181b)](LICENSE)

**Bad Day is a free, open-source tool that tests how your website holds up on a phone in real life:** a cracked screen, blazing sun, slow internet, a bumpy bus and one free hand. It scores mobile usability, accessibility and speed out of 100, shows a picture of each problem and tells you how to fix it.

![A demo shop on a cracked screen, in the sun, on a bus, at 3 a.m., without glasses and with one hand, with a score and a fix for each](docs/demo.gif)

```bash
npx github:techwithhanis/bad-day
```

That opens the app. Type your site's address and press **Ruin it**.

It uses the Chrome or Edge you already have. The results stay on your computer, and there is no account, API key or AI. You need Node 20 or newer.

There is also a [Chrome extension](#chrome-extension), an [Android app](#android-app) and an [iPhone app](#iphone-app).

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

The demo shop above scores 49 out of 100. This is the same shop after changing its colours, button sizes, fixed bar and dark mode. Both pages are in [`demo/`](demo).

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

You get `report.html`, `card.png` to share, `badge.svg` for a README and `report.json` for scripts.

## Chrome extension

Test the page you are looking at with one click. It runs all eight conditions.

```bash
git clone https://github.com/techwithhanis/bad-day
cd bad-day
npm install
npm run build:extension
```

Open `chrome://extensions`, turn on **Developer mode**, press **Load unpacked** and choose `dist/extension`. Then open any site and press the Bad Day button in the toolbar.

It asks for Chrome's `debugger` permission, because that is the only way an extension can copy a slow network, a slow processor and a phone screen. It uses it only on the small window it opens, and Chrome shows a notice while it does. The site opens in your own browser profile, so you are tested as whoever you are signed in as.

## Android app

Test and try sites on a real phone, or share a page to Bad Day from any browser. The source is in [`android/`](android) and needs Android 10 or newer.

![The Android app: ready to test, live mode with a cracked screen, a result and earlier tests](docs/android.png)

Open the `android` folder in Android Studio and press **Run**, or:

```bash
cd android
./gradlew installDebug
```

It runs six conditions. Android does not let an app slow down the network or the processor of a web page, so **One bar of signal** and **Old phone** are left out. Scores also depend on the size of your phone.

## iPhone app

The same six conditions on an iPhone. The source is in [`ios/`](ios) and needs iOS 17.4 or newer, and a Mac with Xcode 16 or newer.

![The iPhone app: a result, live mode with a cracked screen and earlier tests](docs/ios.png)

Open `ios/BadDay.xcodeproj`, choose your team under **Signing & Capabilities**, pick your iPhone and press **Run**. A free Apple account is enough for your own phone.

## GitHub Action

Test every change, and stop the ones that make your site worse.

```yaml
- uses: actions/setup-node@v4
  with: { node-version: 22 }
- uses: techwithhanis/bad-day@v0.4.0
  with:
    url: https://your-site.com
    min: 70
```

The scores and fixes appear in the run's summary. Set `only: sun,bus` to run some conditions. The full report is saved in `bad-day-report`, ready for `actions/upload-artifact`.

## Show your score

Every test also writes `badge.svg`. Add it to your repository and put this in your README:

```markdown
[![Bad Day score](badge.svg)](https://github.com/techwithhanis/bad-day)
```

Ours, for [techwithhanish.com](https://techwithhanish.com): ![Bad Day score: 92/100](docs/badge.svg)

## What it cannot tell you

- These are simulations with fixed settings: a 390×844 phone, a 500-nit screen in 10,000 lux of daylight, and taps that miss by about 10 px. The settings are our choices and live in [`src/score.js`](src/score.js).
- Text on photos and gradients is not measured for sunlight. The report says how much was skipped.
- It tests one page as a visitor who is not signed in, including any cookie banner.
- A score of 100 is not proof of accessibility. Test with real people too.

## Questions

**How do I test my website on a phone screen in sunlight?**
Run `npx github:techwithhanis/bad-day your-site.com --only sun`. It adds reflected daylight to every text colour, lists the text people can no longer read and suggests a colour that works.

**How do I check that my buttons are big enough to tap?**
Use `--only bus`. It aims 300 shaky taps at every button and link and tells you which ones people miss.

**How do I test my site on slow internet?**
Use `--only slow`. It loads the page at 400 kbit/s with a 400 ms delay and measures when the first thing appears.

**Can I test a site on localhost?**
Yes. Run `npx github:techwithhanis/bad-day localhost:3000`.

**How is this different from Lighthouse?**
Lighthouse checks a page against technical rules. Bad Day shows what a person in a bad situation sees, and lets you use the site that way yourself. They work well together.

**Is it free?**
Yes, all of it, under the MIT licence. There is no paid version and no account.

## Contributing

Ideas for a ninth bad condition are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) explains how the code fits together and how to add one.

## Credits

Also free from us: [Quick Question](https://github.com/techwithhanis/quick-question), a GitHub Action that keeps AI slop pull requests out of your review queue, and [Enough News](https://github.com/techwithhanis/enough-news), a daily news digest that ends after ten stories.

Created by **[Shilpa Rani](https://github.com/techwithhanis)**, founder of **[Tech With Hanish](https://techwithhanish.com)**. Browser control by [Playwright](https://playwright.dev).

We turn ideas into web, desktop, Android and iOS apps. If your site had a bad day and you want help fixing it, [talk to us](https://techwithhanish.com/?utm_source=github&utm_medium=readme&utm_campaign=bad-day).

[MIT licensed](LICENSE). You can use and change it freely. Keep the copyright notice when you share it.
