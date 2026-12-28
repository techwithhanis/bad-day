import { chromium } from 'playwright-core';
import { watchFreezes } from './page.js';

export const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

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

const shot = async (page) => (await page.screenshot({ type: 'jpeg', quality: 82 })).toString('base64');

export const SLOW = { offline: false, latency: 400, downloadThroughput: 50_000, uploadThroughput: 50_000 };

export async function playwrightDriver(browser) {
  const studio = await browser.newPage();
  return {
    local: (fn, arg) => studio.evaluate(fn, arg),
    async open(url, { wait, dark, old }) {
      const context = await browser.newContext({ ...PHONE, colorScheme: dark ? 'dark' : 'light' });
      const page = await context.newPage();
      if (old) {
        await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 6 });
        await page.addInitScript(watchFreezes);
      }
      try {
        await page.goto(url, { waitUntil: 'load', timeout: 45_000 });
      } catch (error) {
        // Some sites never stop loading. Test what is there, unless nothing arrived at all.
        if (error.name !== 'TimeoutError' || page.url() === 'about:blank') throw error;
      }
      await page.waitForTimeout(wait);
      return { run: (fn, arg) => page.evaluate(fn, arg), shot: () => shot(page), close: () => context.close() };
    },
    async slow(url) {
      const context = await browser.newContext(PHONE);
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', SLOW);
      const started = Date.now();
      let loaded = 30_000;
      const going = page.goto(url, { waitUntil: 'load', timeout: 30_000 }).then(() => { loaded = Date.now() - started; }, () => {});
      await page.waitForTimeout(5000);
      const image = await Promise.race([shot(page).catch(() => null), page.waitForTimeout(4000).then(() => null)]);
      await going;
      const paint = await page.evaluate(() => performance.getEntriesByName('first-contentful-paint')[0]?.startTime).catch(() => undefined);
      await context.close();
      return { image, paint, loaded };
    },
  };
}
