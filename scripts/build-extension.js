// Puts the extension together in dist/extension. Load that folder in Chrome, or zip it.
import { cp, mkdir, rm } from 'node:fs/promises';
const out = 'dist/extension';
export const SHARED = ['address', 'conditions', 'local', 'page', 'report', 'score', 'spoil', 'ui'];
await rm(out, { recursive: true, force: true });
await mkdir(`${out}/src`, { recursive: true });
await cp('extension', out, { recursive: true });
for (const name of SHARED) await cp(`src/${name}.js`, `${out}/src/${name}.js`);
for (const size of [16, 48, 128]) await cp(`icons/${size}.png`, `${out}/icons/${size}.png`);
await cp('LICENSE', `${out}/LICENSE`);
console.log(`Extension ready in ${out}`);
