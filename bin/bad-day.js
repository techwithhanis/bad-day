#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { run, CONDITIONS } from '../src/run.js';

const help = `
  bad-day <url or html file>

  --only sun,bus     run some conditions: ${Object.keys(CONDITIONS).join(', ')}
  --min 70           exit with an error when the score is lower (for CI)
  --out folder       where to save the report (default: bad-day-report)
  --wait 800         extra milliseconds to wait after the page loads
  --help
`;
export function toUrl(input) {
  if (/^(https?|file):/i.test(input)) return input;
  if (existsSync(input)) return pathToFileURL(resolve(input)).href;
  return `${/^(localhost|127\.|\[::1\])/.test(input) ? 'http' : 'https'}://${input}`;
}

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { only: { type: 'string' }, min: { type: 'string' }, out: { type: 'string', default: 'bad-day-report' }, wait: { type: 'string', default: '800' }, help: { type: 'boolean', short: 'h' } },
  });
  if (values.help || !positionals[0]) { console.log(help); process.exit(values.help ? 0 : 2); }
  const wait = Number(values.wait);
  const min = values.min === undefined ? 0 : Number(values.min);
  if (!(wait >= 0) || !(min >= 0)) throw new Error('--wait and --min need a number.');

  const url = toUrl(positionals[0]);
  console.log(`\n  Giving ${url} a bad day\n`);
  const { report, files } = await run(url, {
    wait, only: values.only?.split(',').map((x) => x.trim()).filter(Boolean),
    log: (r) => console.log(`  ${String(r.score).padStart(3)}  ${r.name.padEnd(23)}${r.says}`),
  });
  await mkdir(values.out, { recursive: true });
  for (const [name, body] of Object.entries(files)) await writeFile(join(values.out, name), body);
  console.log(`\n  ${String(report.score).padStart(3)}  ${report.verdict}\n\n  Open ${join(values.out, 'report.html')}\n`);
  if (report.score < min) { console.error(`  Below the minimum of ${min}.\n`); process.exitCode = 1; }
} catch (error) {
  console.error(`\n  ${error.message.split('\n')[0]}\n`);
  process.exitCode = 2;
}
