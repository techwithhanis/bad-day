import { examine } from './conditions.js';
import { launch, playwrightDriver } from './playwright-driver.js';
import { badge, card, page, summary } from './report.js';

export { launch };
export { CONDITIONS } from './conditions.js';

/** Test one page and return the result with its three files. */
export async function run(url, options) {
  const browser = await launch();
  try {
    const report = await examine(await playwrightDriver(browser), url, options);
    const p = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    await p.setContent(card(report), { waitUntil: 'load' });
    const png = await p.screenshot({ type: 'png' });
    return { report, files: { 'report.html': page(report), 'card.png': png, 'badge.svg': badge(report.score), 'report.json': JSON.stringify(summary(report), null, 2) } };
  } finally {
    await browser.close();
  }
}
