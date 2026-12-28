import { CONDITIONS } from './conditions.js';
import { launch, PHONE, SLOW } from './playwright-driver.js';
import { doubleText } from './page.js';
import { settings, spoil } from './spoil.js';

/** Open a real window on the site, with one bad condition switched on. */
export async function live(url, id, { headless = false } = {}) {
  if (!CONDITIONS[id]) throw new Error(`Unknown condition: ${id}. Choose from ${Object.keys(CONDITIONS).join(', ')}.`);
  const browser = await launch({ headless });
  const context = await browser.newContext({ ...PHONE, colorScheme: id === 'night' ? 'dark' : 'light' });
  await context.addInitScript(spoil, settings(id));
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  if (id === 'slow') {
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', SLOW);
  }
  if (id === 'old') await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  if (id === 'glasses') page.on('load', () => page.evaluate(doubleText).catch(() => {}));
  page.on('close', () => browser.close().catch(() => {}));
  await page.goto(url, { waitUntil: 'commit', timeout: 45_000 }).catch(async (error) => {
    await browser.close();
    throw error;
  });
  return { browser, page };
}
