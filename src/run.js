import { chromium } from 'playwright-core';
import { collect, doubleText } from './page.js';
import * as s from './score.js';

export const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const sum = (list) => list.reduce((n, t) => n + t.length, 0);
const secs = (ms) => `${(ms / 1000).toFixed(1)} s`;
const worst = (list, key) => [...list].sort(key).slice(0, 5);

/** Use the Chrome or Edge already on the computer, so there is nothing to download. */
export async function launch(extra = {}) {
  const options = [
    process.env.BAD_DAY_BROWSER && { executablePath: process.env.BAD_DAY_BROWSER },
    { channel: 'chrome' }, { channel: 'msedge' }, {},
  ].filter(Boolean);
  for (const option of options) {
    try { return await chromium.launch({ ...option, ...extra }); } catch { /* try the next one */ }
  }
  throw new Error('No browser found. Install Chrome, or run: npx playwright install chromium');
}

async function open(browser, url, { wait, setup, ...extra } = {}) {
  const context = await browser.newContext({ ...PHONE, ...extra });
  const page = await context.newPage();
  if (setup) await setup(page, await context.newCDPSession(page));
  try {
    await page.goto(url, { waitUntil: 'load', timeout: 45_000 });
  } catch (error) {
    // Some sites never stop loading. Test what is there, unless nothing arrived at all.
    if (error.name !== 'TimeoutError' || page.url() === 'about:blank') throw error;
  }
  await page.waitForTimeout(wait);
  return page;
}
const shot = async (page) =>
  (await page.screenshot({ type: 'jpeg', quality: 82 })).toString('base64');

export const CONDITIONS = {
  sun: {
    name: 'Blazing sun',
    async run({ base }) {
      const lost = base.texts.filter(s.washedOut);
      const total = sum(base.texts);
      const score = s.share(total - sum(lost), total);
      return {
        score, image: base.image,
        fix: lost.length ? 'Use darker text on light backgrounds, or lighter text on dark ones.' : '',
        says: lost.length ? `${100 - score}% of the text washes out in daylight.` : 'All the text we could measure stays readable in daylight.',
        note: base.skipped ? `${base.skipped} pieces of text sit on photos or gradients and were not measured.` : '',
        items: worst(lost, (a, b) => s.contrast(a.color, a.bg) - s.contrast(b.color, b.bg))
          .map((t) => `“${t.text}” drops to ${s.contrast(t.color, t.bg).toFixed(1)}:1. Try ${s.readable(t)}`),
      };
    },
  },
  bus: {
    name: 'Bumpy bus',
    async run({ base }) {
      const taps = s.shakyTaps(base.targets);
      const score = taps.length ? s.average(taps.map((t) => t.hit * 100)) : 100;
      const wrong = s.average(taps.map((t) => t.wrong * 100));
      return {
        score, image: base.image,
        dots: taps.filter((t) => t.y < base.screen.h).flatMap((t) => t.dots),
        fix: score < 90 ? 'Make buttons at least 44 px tall and leave a gap between them.' : '',
        says: taps.length ? `${score}% of shaky taps land. ${wrong}% press something else instead.` : 'There is nothing to tap.',
        items: worst(taps.filter((t) => t.hit < 0.9), (a, b) => a.hit - b.hit)
          .map((t) => `“${t.label}” (${Math.round(t.w)}×${Math.round(t.h)} px) is hit ${Math.round(t.hit * 100)}% of the time`),
      };
    },
  },
  hand: {
    name: 'One free hand',
    async run({ base }) {
      const first = base.targets.filter((t) => t.y < base.screen.h);
      const far = first.filter((t) => s.outOfReach(t, base.screen));
      return {
        score: s.share(first.length - far.length, first.length), image: base.image, boxes: far,
        fix: far.length ? 'Repeat the main action lower on the page, where a thumb rests.' : '',
        says: far.length ? `${far.length} of ${first.length} buttons on the first screen are too high for a thumb.` : 'Every button on the first screen is within reach.',
        items: far.slice(0, 5).map((t) => `“${t.label}” is out of reach`),
      };
    },
  },
  crack: {
    name: 'Cracked screen',
    async run({ base }) {
      const fixed = base.targets.filter((t) => t.fixed);
      const dead = fixed.filter((t) => s.underCrack(t, base.screen));
      return {
        score: s.share(fixed.length - dead.length, fixed.length), image: base.image, boxes: dead,
        fix: dead.length ? 'Put the same buttons in the page itself, so people can scroll to them.' : '',
        says: dead.length ? `${dead.length} fixed ${dead.length === 1 ? 'button is' : 'buttons are'} stuck under the dead strip and cannot be scrolled out.` : 'Nothing is stuck under the dead strip.',
        items: dead.slice(0, 5).map((t) => `“${t.label}” cannot be pressed`),
      };
    },
  },
  slow: {
    name: 'One bar of signal',
    async run({ browser, url }) {
      const context = await browser.newContext(PHONE);
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 50_000, uploadThroughput: 50_000 });
      const started = Date.now();
      let loaded = 30_000;
      const going = page.goto(url, { waitUntil: 'load', timeout: 30_000 }).then(() => { loaded = Date.now() - started; }, () => {});
      await page.waitForTimeout(5000);
      const image = await Promise.race([shot(page).catch(() => null), page.waitForTimeout(4000).then(() => null)]);
      await going;
      const paint = await page.evaluate(() => performance.getEntriesByName('first-contentful-paint')[0]?.startTime).catch(() => undefined);
      await context.close();
      const first = paint ?? 30_000;
      return {
        score: s.ramp(first, 3000, 15_000), image, blank: first > 5000,
        fix: first > 3000 ? 'Send less before the first text: inline the key CSS, defer scripts and trim fonts.' : '',
        says: paint === undefined ? 'Nothing appeared within 30 seconds.' : `The first thing appears after ${secs(first)}.`,
        note: 'The picture shows the screen after 5 seconds at 400 kbit/s.',
        items: loaded >= 30_000 ? ['The page had not finished loading after 30 seconds'] : [`The page finished loading after ${secs(loaded)}`],
      };
    },
  },
  old: {
    name: 'Old phone, 3% battery',
    async run({ browser, url, wait }) {
      const page = await open(browser, url, {
        wait: wait + 1500,
        setup: async (p, cdp) => {
          await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
          await p.addInitScript(() => {
            window.__badDay = [];
            new PerformanceObserver((l) => window.__badDay.push(...l.getEntries().map((e) => e.duration)))
              .observe({ type: 'longtask', buffered: true });
          });
        },
      });
      const tasks = await page.evaluate(() => window.__badDay || []);
      const frozen = tasks.reduce((n, d) => n + Math.max(0, d - 50), 0);
      const image = await shot(page);
      await page.context().close();
      return {
        score: s.ramp(frozen, 300, 4000), image, frozen,
        fix: frozen > 300 ? 'Split up or defer the JavaScript that runs while the page loads.' : '',
        says: frozen < 50 ? 'It never freezes.' : `The page ignores taps for ${secs(frozen)} while it loads.`,
        items: tasks.length ? [`The longest freeze lasts ${secs(Math.max(...tasks))}`] : [],
      };
    },
  },
  glasses: {
    name: 'Forgot the glasses',
    async run({ browser, url, wait }) {
      const page = await open(browser, url, { wait });
      const r = await page.evaluate(doubleText);
      await page.waitForTimeout(200);
      const image = await shot(page);
      await page.context().close();
      const kept = s.share(r.total - sum(r.lost), r.total);
      return {
        score: r.sideways ? Math.min(kept, 60) : kept, image,
        fix: r.lost.length || r.sideways ? 'Let boxes grow with their text. Avoid fixed heights and white-space: nowrap.' : '',
        says: r.lost.length ? `${100 - kept}% of the text is cut off at double size.` : 'No text is cut off at double size.',
        items: [r.sideways && 'The page now scrolls sideways', ...worst(r.lost, (a, b) => b.length - a.length).map((t) => `“${t.text}” is cut off`)].filter(Boolean).slice(0, 5),
      };
    },
  },
  night: {
    name: '3 a.m. in bed',
    async run({ browser, url, wait, studio }) {
      const page = await open(browser, url, { wait, colorScheme: 'dark' });
      const image = await shot(page);
      await page.context().close();
      const light = await studio.evaluate(async (src) => {
        const img = new Image();
        img.src = `data:image/jpeg;base64,${src}`;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = 60; c.height = 130;
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0, 60, 130);
        const d = g.getImageData(0, 0, 60, 130).data;
        let n = 0;
        const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
        for (let i = 0; i < d.length; i += 4) n += 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]);
        return n / (d.length / 4);
      }, image);
      const percent = Math.round(light * 100);
      return {
        score: s.ramp(light, 0.2, 0.9), image, light,
        fix: light > 0.27 ? 'Add dark colours with @media (prefers-color-scheme: dark).' : '',
        says: `The screen glows at ${percent}% of full white with dark mode on.`,
        items: light > 0.5 ? ['The page stays bright when the phone asks for dark mode'] : [],
      };
    },
  },
};

export async function run(url, { only, wait = 800, begin = () => {}, log = () => {} } = {}) {
  const ids = only?.length ? only : Object.keys(CONDITIONS);
  const unknown = ids.filter((id) => !CONDITIONS[id]);
  if (unknown.length) throw new Error(`Unknown condition: ${unknown.join(', ')}. Choose from ${Object.keys(CONDITIONS).join(', ')}.`);
  const browser = await launch();
  try {
    const page = await open(browser, url, { wait });
    const base = await page.evaluate(collect);
    base.image = await shot(page);
    await page.context().close();
    const studio = await browser.newPage();
    const results = [];
    for (const id of ids) {
      const c = CONDITIONS[id];
      begin({ id, name: c.name });
      const r = { id, name: c.name, ...(await c.run({ browser, url, wait, base, studio })) };
      results.push(r);
      log(r);
    }
    const score = s.average(results.map((r) => r.score));
    const report = { url, title: base.title, score, verdict: s.verdict(score), results };
    const { render } = await import('./report.js');
    const files = await render(browser, report);
    return { report, files };
  } finally {
    await browser.close();
  }
}
