import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { run } from '../src/run.js';

const at = (p) => new URL(`../${p}`, import.meta.url);
const score = (report, id) => report.results.find((r) => r.id === id).score;
const serve = async (handler) => {
  const server = createServer(handler);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return [`http://127.0.0.1:${server.address().port}/`, () => server.close()];
};

test('the fixed demo beats the broken one everywhere it should', async () => {
  const before = (await run(at('demo/before.html').href)).report;
  const after = (await run(at('demo/after.html').href)).report;
  for (const id of ['sun', 'bus', 'hand', 'crack', 'glasses', 'night']) {
    assert.ok(score(after, id) > score(before, id), id);
  }
  assert.ok(before.score < 60 && after.score > 90);
});

test('a page held back by heavy CSS scores badly on one bar of signal', async () => {
  const [url, close] = await serve((req, res) => {
    if (req.url === '/big.css') { res.setHeader('content-type', 'text/css'); res.end(`/*${'x'.repeat(450_000)}*/`); }
    else { res.setHeader('content-type', 'text/html'); res.end('<link rel=stylesheet href=/big.css><h1>Hello</h1>'); }
  });
  try {
    const r = (await run(url, { only: ['slow'] })).report.results[0];
    assert.ok(r.score < 70, `${r.score}`);
    assert.equal(r.blank, true);
  } finally { close(); }
});

test('page text is escaped in the report', async () => {
  const [url, close] = await serve((_, res) => {
    res.setHeader('content-type', 'text/html');
    res.end('<style>a{color:#ccc}</style><a href=x>&lt;img src=x onerror=alert(1)&gt;</a>');
  });
  try {
    const { files } = await run(url, { only: ['sun', 'bus'] });
    assert.ok(!files['report.html'].includes('<img src=x'));
  } finally { close(); }
});

test('the command writes files and --min fails the build', () => {
  const out = mkdtempSync(join(tmpdir(), 'bad-day-'));
  const cli = (...args) => spawnSync(process.execPath, [fileURLToPath(at('bin/bad-day.js')), ...args], { encoding: 'utf8' });
  const demo = fileURLToPath(at('demo/before.html'));
  assert.equal(cli(demo, '--only', 'sun', '--out', out, '--min', '90').status, 1);
  assert.equal(JSON.parse(readFileSync(join(out, 'report.json'))).results.length, 1);
  assert.equal(cli(demo, '--only', 'nope').status, 2);
  assert.equal(cli('--port', 'abc').status, 2);
});
