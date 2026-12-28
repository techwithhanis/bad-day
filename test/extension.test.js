import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

test('the Chrome extension scores the demo like the terminal does', { skip: process.env.BAD_DAY_CHROMIUM ? false : 'set BAD_DAY_CHROMIUM to a Chromium that can load extensions' }, async () => {
  execFileSync(process.execPath, ['scripts/build-extension.js']);
  const site = createServer((_, res) => { res.setHeader('content-type', 'text/html'); res.end(readFileSync('demo/before.html')); });
  await new Promise((r) => site.listen(0, '127.0.0.1', r));
  const dir = resolve('dist/extension');
  const context = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'bad-day-ext-')), {
    executablePath: process.env.BAD_DAY_CHROMIUM, headless: false,
    args: [`--disable-extensions-except=${dir}`, `--load-extension=${dir}`, '--no-sandbox', ...(process.env.DISPLAY ? [] : ['--headless=new'])],
    viewport: { width: 1280, height: 900 },
  });
  try {
    const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
    const id = new URL(worker.url()).host;
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`chrome-extension://${id}/app.html?url=${encodeURIComponent(`http://127.0.0.1:${site.address().port}/`)}`);
    await page.click('#go');
    await page.waitForSelector('#total:not([hidden]), #status.bad', { timeout: 90_000 });
    if (process.env.SHOTS) await page.screenshot({ path: join(process.env.SHOTS, 'extension.png'), fullPage: true });
    assert.equal(await page.locator('#status.bad').count(), 0, await page.textContent('#status'));
    const score = async (c) => parseInt(await page.textContent(`#c-${c} .n`), 10);
    assert.equal(await page.locator('article .n').count(), 8);
    assert.equal(await score('sun'), 28);
    assert.equal(await score('crack'), 0);
    assert.ok(await score('night') < 15);
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('#runs button:has-text("Save picture")')]);
    const path = await file.path();
    assert.equal(readFileSync(path).readUInt32BE(16), 1600);
    if (process.env.SHOTS) await file.saveAs(join(process.env.SHOTS, 'extension-card.png'));
    await page.click('#runs button:has-text("Report")');
    await page.frameLocator('dialog iframe').locator('h1').waitFor();
    await page.click('dialog button');
    const [win] = await Promise.all([context.waitForEvent('page'), page.click('[data-live=crack]')]);
    await win.waitForSelector('#bad-day-live', { state: 'attached' });
    assert.deepEqual(errors, []);
  } finally { await context.close(); site.closeAllConnections(); site.close(); }
});
