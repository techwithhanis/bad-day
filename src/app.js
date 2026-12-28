import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { run, CONDITIONS } from './run.js';
import { live } from './live.js';
import { article } from './report.js';
import { plain, siteUrl } from './address.js';
import * as history from './history.js';
import { screen } from './screen.js';

export { siteUrl };

const SCRIPTS = ['web.js', 'ui.js', 'report.js', 'score.js'];

/** The app is a small server that only this computer can reach. */
export async function serve({ port = 0, headless = false } = {}) {
  const key = randomBytes(18).toString('base64url');
  let busy = false;
  const windows = new Set();

  const server = createServer(async (req, res) => {
    const send = (code, type, body) => {
      res.writeHead(code, {
        'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
        'content-security-policy': "default-src 'none'; img-src data: 'self'; style-src 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      });
      res.end(body);
    };
    const json = (code, value) => send(code, 'application/json', JSON.stringify(value));
    try {
      // A random key and a fixed host stop other websites from driving this server.
      const { port: at } = server.address();
      if (![`127.0.0.1:${at}`, `localhost:${at}`].includes(req.headers.host)) return send(403, 'text/plain', 'Forbidden');
      const url = new URL(req.url, 'http://127.0.0.1');
      const [, given, ...rest] = url.pathname.split('/');
      if (given !== key) return send(403, 'text/plain', 'Open the link printed in the terminal.');
      const path = rest.join('/');

      if (req.method === 'GET' && path === '') return send(200, 'text/html; charset=utf-8', screen(Object.entries(CONDITIONS).map(([id, c]) => ({ id, name: c.name }))));
      if (req.method === 'GET' && SCRIPTS.includes(path)) return send(200, 'text/javascript; charset=utf-8', await readFile(new URL(path, import.meta.url)));
      if (req.method === 'GET' && path === 'runs') return json(200, await history.list());
      if (rest[0] === 'runs' && rest[1]) {
        if (req.method === 'DELETE') { await history.remove(rest[1]); return json(200, {}); }
        const type = { 'report.html': 'text/html; charset=utf-8', 'card.png': 'image/png', 'report.json': 'application/json' }[rest[2]];
        if (req.method === 'GET' && type) return send(200, type, await history.read(rest[1], rest[2]).catch(() => { throw new Error('That report is gone.'); }));
      }
      if (req.method === 'POST' && path === 'live') {
        const opened = await live(siteUrl(url.searchParams.get('url')), url.searchParams.get('id'), { headless });
        windows.add(opened.browser);
        opened.browser.on('disconnected', () => windows.delete(opened.browser));
        return json(200, {});
      }
      if (req.method === 'POST' && path === 'run') {
        const site = siteUrl(url.searchParams.get('url'));
        if (busy) return json(409, { error: 'A test is already running.' });
        busy = true;
        try {
          const before = (await history.list()).find((r) => r.url === site);
          res.writeHead(200, { 'content-type': 'application/x-ndjson', 'cache-control': 'no-store' });
          const line = (value) => res.write(`${JSON.stringify(value)}\n`);
          try {
            const { report, files } = await run(site, {
              begin: (c) => line({ begin: c.id }),
              log: (r) => line({ id: r.id, html: article(r), was: before?.scores[r.id] }),
            });
            line({ done: true, run: await history.save(files), score: report.score, verdict: report.verdict, was: before?.score });
          } catch (error) { line({ error: plain(error) }); }
          return res.end();
        } finally { busy = false; }
      }
      return send(404, 'text/plain', 'Not found');
    } catch (error) {
      if (!res.headersSent) return json(400, { error: plain(error) });
      res.end();
    }
  });
  await new Promise((ok, no) => server.once('error', no).listen(port, '127.0.0.1', ok));
  return {
    url: `http://127.0.0.1:${server.address().port}/${key}/`,
    close: async () => {
      await Promise.all([...windows].map((b) => b.close().catch(() => {})));
      server.closeAllConnections();
      await new Promise((r) => server.close(r));
    },
  };
}

export function openInBrowser(url) {
  const [cmd, ...args] = { darwin: ['open', url], win32: ['rundll32', 'url.dll,FileProtocolHandler', url] }[process.platform] || ['xdg-open', url];
  spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}
