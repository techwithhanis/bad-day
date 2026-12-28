// Draws the app icon in every size. Run it after changing icons/icon.svg.
import { mkdir, readFile } from 'node:fs/promises';
import { launch } from '../src/run.js';
const svg = await readFile(new URL('../icons/icon.svg', import.meta.url), 'utf8');
const browser = await launch();
const page = await browser.newPage();
await mkdir('icons', { recursive: true });
for (const size of [16, 48, 128, 512]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>${svg}`);
  await page.screenshot({ path: `icons/${size}.png`, omitBackground: true });
}
await browser.close();
