import { CONDITIONS, examine } from './conditions.js';
import { plain, siteUrl } from './address.js';
import { article, card, page } from './report.js';
import { showReport } from './ui.js';

// Backend shared by the Chrome extension and the Android app: test here, save here.

const KEEP = 20;
const db = new Promise((ok, no) => {
  const open = indexedDB.open('bad-day', 1);
  open.onupgradeneeded = () => open.result.createObjectStore('runs', { keyPath: 'id' });
  open.onsuccess = () => ok(open.result);
  open.onerror = () => no(open.error);
});
const runs = async (mode, act) => {
  const store = (await db).transaction('runs', mode).objectStore('runs');
  return new Promise((ok, no) => {
    const q = act(store);
    q.onsuccess = () => ok(q.result);
    q.onerror = () => no(q.error);
  });
};
const all = async () => (await runs('readonly', (s) => s.getAll())).sort((a, b) => b.id - a.id);

/** Draw a page of HTML into a PNG. */
export async function toPng(html, width = 1600, height = 900) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.body.prepend(...doc.querySelectorAll('style'));
  doc.body.style.position = 'relative';
  const xml = new XMLSerializer().serializeToString(doc.body);
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject width="100%" height="100%">${xml}</foreignObject></svg>`)}`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d').drawImage(img, 0, 0);
  return canvas.toDataURL('image/png');
}

/** savePicture gets the share picture as a page of HTML, 1600 by 900. */
export function localBackend(driver, { live, savePicture, ...rest }) {
  return {
    conditions: Object.entries(CONDITIONS).filter(([id]) => !driver.skips?.includes(id)).map(([id, c]) => ({ id, name: c.name })),
    async run(input, on) {
      const url = siteUrl(input);
      const before = (await all()).find((r) => r.report.url === url)?.report;
      const was = (id) => before?.results.find((r) => r.id === id)?.score;
      try {
        await driver.start?.();
        const report = await examine(driver, url, {
          begin: (c) => on.begin(c.id),
          log: (r) => on.result(r.id, article(r), was(r.id)),
        });
        await runs('readwrite', (s) => s.put({ id: Date.now(), report }));
        for (const old of (await all()).slice(KEEP)) await runs('readwrite', (s) => s.delete(old.id));
        return { ...report, was: before?.score };
      } catch (error) {
        throw new Error(plain(error));
      } finally {
        await driver.end?.();
      }
    },
    live: async (input, id) => {
      const url = siteUrl(input);
      try { return await live(url, id); } catch (error) { throw new Error(plain(error)); }
    },
    history: async () => (await all()).map(({ id, report }) => ({ id, when: id, url: report.url, score: report.score })),
    actions: (r) => {
      const saved = () => runs('readonly', (s) => s.get(r.id));
      return [
        { label: 'Report', run: async () => showReport(page((await saved()).report)) },
        { label: 'Save picture', run: async () => savePicture(card((await saved()).report)) },
      ];
    },
    remove: (id) => runs('readwrite', (s) => s.delete(id)),
    ...rest,
  };
}
