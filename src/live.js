import { CONDITIONS, launch, PHONE } from './run.js';
import { crack } from './report.js';
import { doubleText } from './page.js';
import { DEAD, REACH, SHAKE } from './score.js';

/** Runs inside every page. Styles are set from script, so a strict site policy cannot block them. */
export function spoil({ id, crackSvg, dead, reach, shake }) {
  const start = () => {
    if (document.getElementById('bad-day-live')) return;
    const host = document.createElement('div');
    host.id = 'bad-day-live';
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none';
    const root = host.attachShadow({ mode: 'closed' });
    const layer = (css) => {
      const el = document.createElement('div');
      el.style.cssText = `position:absolute;${css}`;
      root.append(el);
      return el;
    };
    if (id === 'sun') {
      layer('inset:0;background:#fff;opacity:.42');
      layer('inset:0;background:radial-gradient(circle at 78% 16%,#fff 0 8%,rgba(255,255,255,.82) 20%,rgba(255,255,255,0) 58%)');
    }
    if (id === 'hand') layer(`left:0;right:0;top:0;height:${reach * 100}%;background:rgba(20,24,27,.45);border-bottom:3px dashed #fff;pointer-events:auto`);
    if (id === 'crack') {
      layer(`left:0;right:0;bottom:0;height:${dead}px;background:rgba(12,13,15,.9);pointer-events:auto`);
      const svg = new DOMParser().parseFromString(crackSvg, 'image/svg+xml').documentElement;
      svg.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
      root.append(document.importNode(svg, true));
    }
    if (id === 'glasses') layer('inset:0;backdrop-filter:blur(1.4px)');
    if (id === 'night') layer('inset:0;box-shadow:inset 0 0 90px rgba(0,0,0,.6)');
    if (id === 'bus') {
      document.documentElement.animate(
        [[0, 0], [5, -7], [-4, 6], [3, 9], [-6, -5], [0, 0]].map(([x, y]) => ({ translate: `${x}px ${y}px` })),
        { duration: 620, iterations: Infinity });
    }
    document.documentElement.append(host);
  };
  if (id === 'bus') {
    const off = () => (Math.random() + Math.random() + Math.random() - 1.5) * 2 * shake;
    addEventListener('click', (e) => {
      if (!e.isTrusted) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const hit = document.elementFromPoint(e.clientX + off(), e.clientY + off());
      hit?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
    }, true);
  }
  if (document.documentElement && document.readyState !== 'loading') start();
  else addEventListener('DOMContentLoaded', start);
}

/** Open a real window on the site, with one bad condition switched on. */
export async function live(url, id, { headless = false } = {}) {
  if (!CONDITIONS[id]) throw new Error(`Unknown condition: ${id}. Choose from ${Object.keys(CONDITIONS).join(', ')}.`);
  const browser = await launch({ headless });
  const context = await browser.newContext({ ...PHONE, colorScheme: id === 'night' ? 'dark' : 'light' });
  await context.addInitScript(spoil, {
    id, dead: DEAD, reach: REACH, shake: SHAKE,
    crackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844" preserveAspectRatio="xMidYMin slice">${crack()}</svg>`,
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  if (id === 'slow') {
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 400, downloadThroughput: 50_000, uploadThroughput: 50_000 });
  }
  if (id === 'old') await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
  if (id === 'glasses') page.on('load', () => page.evaluate(doubleText).catch(() => {}));
  page.on('close', () => browser.close().catch(() => {}));
  await page.goto(url, { waitUntil: 'commit', timeout: 45_000 }).catch(async (error) => {
    await browser.close();
    throw error;
  });
  return { browser, page };
}
