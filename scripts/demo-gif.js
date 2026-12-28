// Makes docs/demo.gif from the demo shop. Needs ffmpeg.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { examine } from '../src/conditions.js';
import { launch, playwrightDriver } from '../src/playwright-driver.js';
import { article, cards, css } from '../src/report.js';
const dir = 'dist/gif';
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
const browser = await launch();
const report = await examine(await playwrightDriver(browser), new URL('../demo/before.html', import.meta.url).href);
const page = await browser.newPage({ viewport: { width: 760, height: 470 } });
const order = ['crack', 'sun', 'bus', 'night', 'glasses', 'hand'];
let n = 0;
const frame = (count) => page.screenshot({ path: `${dir}/${String(n).padStart(3, '0')}.png` }).then(async (png) => {
  const { writeFileSync } = await import('node:fs');
  for (let i = 0; i < count; i++) writeFileSync(`${dir}/${String(n++).padStart(3, '0')}.png`, png);
});
for (const id of order) {
  const r = report.results.find((x) => x.id === id);
  await page.setContent(`<style>${css}${cards}body{padding:16px;overflow:hidden}article{height:438px;grid-template-columns:182px 1fr;gap:40px;align-content:center;align-items:center}h2{font-size:34px}.n{font-size:92px}p{font-size:21px}ul,.fix{font-size:17px!important}</style>${article({ ...r, items: r.items.slice(0, 2) })}`);
  if (id !== 'bus') { await frame(20); continue; }
  for (let i = 0; i < 20; i++) {
    await page.evaluate((k) => { document.querySelector('.phone').style.translate = `${Math.sin(k * 2.1) * 16}px ${Math.cos(k * 1.7) * 18}px`; }, i);
    await frame(1);
  }
}
await browser.close();
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '10', '-i', `${dir}/%03d.png`, '-vf', 'split[a][b];[a]palettegen=max_colors=160:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle', 'docs/demo.gif']);
