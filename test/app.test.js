import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { request } from 'node:http';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { launch } from '../src/run.js';
import { live } from '../src/live.js';
import { serve, siteUrl } from '../src/app.js';
import { contrast, readable, washedOut } from '../src/score.js';

process.env.BAD_DAY_HOME = mkdtempSync(join(tmpdir(), 'bad-day-home-'));
const html = '<!doctype html><meta name=viewport content="width=device-width"><style>p{color:#bbb}a{position:fixed;left:0;right:0;bottom:0;height:50px}</style><p>Pale words</p><button style="position:absolute;left:100px;top:400px;width:180px;height:90px" onclick="document.title=\'hit\'">Go</button><a href=#x>Pay</a>';
const site = createServer((_, res) => { res.setHeader('content-type', 'text/html'); res.setHeader('content-security-policy', "default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'"); res.end(html); });
await new Promise((r) => site.listen(0, '127.0.0.1', r));
const address = `http://127.0.0.1:${site.address().port}/`;
test.after(() => { site.closeAllConnections(); site.close(); });

test('the suggested colour is readable', () => {
  for (const t of [{ color: [190, 190, 190], bg: [255, 255, 255], size: 14 }, { color: [40, 40, 60], bg: [10, 10, 20], size: 14 }]) {
    const n = parseInt(readable(t).slice(1), 16);
    const color = [n >> 16, (n >> 8) & 255, n & 255];
    assert.equal(washedOut({ ...t, color }), false);
    assert.ok(contrast(color, t.bg, 0.05) >= 4.5);
  }
});

test('the app opens websites only', () => {
  assert.equal(siteUrl('example.com'), 'https://example.com/');
  assert.equal(siteUrl('localhost:3000'), 'http://localhost:3000/');
  assert.throws(() => siteUrl('file:///etc/passwd'));
  assert.throws(() => siteUrl('javascript:alert(1)'));
  assert.throws(() => siteUrl(''));
});

test('other websites cannot use the app', async () => {
  const app = await serve({ headless: true });
  try {
    const u = new URL(app.url);
    assert.equal((await fetch(`${u.origin}/runs`)).status, 403);
    const status = await new Promise((r) => request({ host: '127.0.0.1', port: u.port, path: u.pathname, headers: { host: 'evil.example' } }, (x) => { x.resume(); r(x.statusCode); }).end());
    assert.equal(status, 403);
    assert.equal((await fetch(`${app.url}runs/..%2f..%2fetc/report.html`)).status, 400);
  } finally { await app.close(); }
});

test('type an address, get eight results, then see the change next time', async () => {
  const app = await serve({ headless: true });
  const browser = await launch();
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(app.url);
    await page.fill('#url', address);
    await page.click('#go');
    await page.waitForSelector('#total:not([hidden])', { timeout: 60_000 });
    assert.equal(await page.locator('article .n').count(), 8);
    assert.equal(await page.locator('#runs tr').count(), 1);
    const [report] = await Promise.all([page.waitForEvent('popup'), page.click('#runs a')]);
    await report.waitForSelector('h1');
    assert.match(await report.textContent('footer'), /Shilpa Rani/);
    await page.click('#runs button');
    await page.waitForSelector('#past', { state: 'hidden' });
    await page.fill('#url', 'file:///etc/passwd');
    await page.click('#go');
    await page.waitForSelector('#status.bad');
    assert.deepEqual(errors, []);
  } finally { await browser.close(); await app.close(); }
});

test('live mode blocks the dead strip and lets the rest work', async () => {
  const { browser, page } = await live(address, 'crack', { headless: true });
  try {
    await page.waitForSelector('#bad-day-live', { state: 'attached' });
    await page.mouse.click(190, 820);
    assert.ok(!page.url().endsWith('#x'), 'the button under the crack is dead');
    await page.mouse.click(190, 445);
    assert.equal(await page.title(), 'hit');
  } finally { await browser.close(); }
});

test('live bus taps still reach a big button', async () => {
  const { browser, page } = await live(address, 'bus', { headless: true });
  try {
    await page.waitForSelector('#bad-day-live', { state: 'attached' });
    await page.mouse.click(190, 445);
    assert.equal(await page.title(), 'hit');
  } finally { await browser.close(); }
});
