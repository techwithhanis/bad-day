#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { run, CONDITIONS } from '../src/run.js';
import { live } from '../src/live.js';
import { openInBrowser, serve } from '../src/app.js';

const help = `
  bad-day                    open the app
  bad-day <url or html file> test one page in the terminal
  bad-day <url> --live crack use the site yourself with one condition on

  --only sun,bus     run some conditions: ${Object.keys(CONDITIONS).join(', ')}
  --min 70           exit with an error when the score is lower (for CI)
  --out folder       where to save the report (default: bad-day-report)
  --wait 800         extra milliseconds to wait after the page loads
  --port 4000        port for the app (default: any free one)
  --no-open          do not open the app in a browser
  --help

  Made by Shilpa Rani, Tech With Hanish. https://techwithhanish.com
`;
function toUrl(input) {
  if (/^(https?|file):/i.test(input)) return input;
  if (existsSync(input)) return pathToFileURL(resolve(input)).href;
  return `${/^(localhost|127\.|\[::1\])/.test(input) ? 'http' : 'https'}://${input}`;
}

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { only: { type: 'string' }, min: { type: 'string' }, out: { type: 'string', default: 'bad-day-report' }, wait: { type: 'string', default: '800' }, live: { type: 'string' }, port: { type: 'string', default: '0' }, 'no-open': { type: 'boolean' }, help: { type: 'boolean', short: 'h' } },
  });
  if (values.help) { console.log(help); process.exit(0); }
  if (!positionals[0]) await app(values);
  else if (values.live) await tryLive(positionals[0], values.live);
  else await test(positionals[0], values);
} catch (error) {
  console.error(`\n  ${error.message.split('\n')[0]}\n`);
  process.exitCode = 2;
}

async function app(values) {
  const port = Number(values.port);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('--port needs a number from 0 to 65535.');
  const server = await serve({ port });
  console.log(`\n  Bad Day is open at\n\n  ${server.url}\n\n  Press Ctrl+C to stop.\n`);
  if (!values['no-open']) openInBrowser(server.url);
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close().then(() => process.exit(0)));
}

async function tryLive(site, id) {
  const { browser } = await live(toUrl(site), id);
  console.log(`\n  A window is open with ${CONDITIONS[id].name}. Close it to finish.\n`);
  await new Promise((done) => browser.on('disconnected', done));
}

async function test(site, values) {
  const wait = Number(values.wait);
  const min = values.min === undefined ? 0 : Number(values.min);
  if (!(wait >= 0) || !(min >= 0)) throw new Error('--wait and --min need a number.');

  const url = toUrl(site);
  console.log(`\n  Giving ${url} a bad day\n`);
  const { report, files } = await run(url, {
    wait, only: values.only?.split(',').map((x) => x.trim()).filter(Boolean),
    log: (r) => console.log(`  ${String(r.score).padStart(3)}  ${r.name.padEnd(23)}${r.says}`),
  });
  await mkdir(values.out, { recursive: true });
  for (const [name, body] of Object.entries(files)) await writeFile(join(values.out, name), body);
  console.log(`\n  ${String(report.score).padStart(3)}  ${report.verdict}\n\n  Open ${join(values.out, 'report.html')}\n`);
  if (report.score < min) { console.error(`  Below the minimum of ${min}.\n`); process.exitCode = 1; }
}
