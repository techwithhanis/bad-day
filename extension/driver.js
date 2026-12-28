import { doubleText, watchFreezes } from './src/page.js';
import { settings, spoil } from './src/spoil.js';

// Drives a small window through Chrome's own debugger, the same way DevTools does.

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const SLOW = { offline: false, latency: 400, downloadThroughput: 50_000, uploadThroughput: 50_000 };
const call = (fn, arg) => `(${fn})(${arg === undefined ? '' : JSON.stringify(arg)})`;

class Phone {
  static async open() {
    const win = await chrome.windows.create({ url: 'about:blank', type: 'popup', width: 420, height: 900, focused: true });
    const phone = new Phone();
    phone.tab = { tabId: win.tabs[0].id };
    phone.waiting = [];
    phone.hear = (source, method) => {
      if (source.tabId !== phone.tab.tabId) return;
      phone.waiting = phone.waiting.filter((w) => w.method !== method || (w.ok(), false));
    };
    chrome.debugger.onEvent.addListener(phone.hear);
    try {
      await chrome.debugger.attach(phone.tab, '1.3');
      for (const domain of ['Page', 'Network', 'Runtime']) await phone.send(`${domain}.enable`);
      await phone.send('Network.setCacheDisabled', { cacheDisabled: true });
      await phone.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
      await phone.send('Emulation.setTouchEmulationEnabled', { enabled: true });
      await phone.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    } catch (error) { await phone.close(); throw error; }
    return phone;
  }
  send(method, params) { return chrome.debugger.sendCommand(this.tab, method, params); }
  once(method, ms) {
    return new Promise((ok) => {
      this.waiting.push({ method, ok: () => ok(true) });
      setTimeout(() => ok(false), ms);
    });
  }
  async go(url, ms = 45_000) {
    const loaded = this.once('Page.loadEventFired', ms);
    const { errorText } = await this.send('Page.navigate', { url });
    if (errorText) throw new Error(errorText);
    return loaded;
  }
  async run(fn, arg) {
    const { result, exceptionDetails } = await this.send('Runtime.evaluate', { expression: call(fn, arg), returnByValue: true, awaitPromise: true });
    if (exceptionDetails) throw new Error('The page could not be measured.');
    return result.value;
  }
  async shot() { return (await this.send('Page.captureScreenshot', { format: 'jpeg', quality: 82 })).data; }
  async early(fn, arg) { return (await this.send('Page.addScriptToEvaluateOnNewDocument', { source: call(fn, arg) })).identifier; }
  async close() {
    chrome.debugger.onEvent.removeListener(this.hear);
    await chrome.debugger.detach(this.tab).catch(() => {});
    await chrome.tabs.remove(this.tab.tabId).catch(() => {});
  }
}

let phone;
export const driver = {
  local: (fn, arg) => fn(arg),
  async start() { phone = await Phone.open(); },
  async end() { await phone?.close(); phone = null; },
  async open(url, { wait, dark, old }) {
    await phone.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] });
    const script = old && await phone.early(watchFreezes);
    if (old) await phone.send('Emulation.setCPUThrottlingRate', { rate: 6 });
    await phone.go(url);
    await sleep(wait);
    const p = phone;
    return {
      run: (fn, arg) => p.run(fn, arg),
      shot: () => p.shot(),
      async close() {
        if (old) {
          await p.send('Emulation.setCPUThrottlingRate', { rate: 1 });
          await p.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: script });
        }
        await p.go('about:blank', 2000);
      },
    };
  },
  async slow(url) {
    await phone.send('Network.emulateNetworkConditions', SLOW);
    const started = Date.now();
    let loaded = 30_000;
    const going = phone.go(url, 30_000).then((ok) => { if (ok) loaded = Date.now() - started; }, () => {});
    await sleep(5000);
    const image = await Promise.race([phone.shot().catch(() => null), sleep(4000).then(() => null)]);
    await going;
    const paint = await phone.run(() => performance.getEntriesByName('first-contentful-paint')[0]?.startTime).catch(() => undefined);
    await phone.send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await phone.go('about:blank', 2000);
    return { image, paint, loaded };
  },
};

/** Open the site in a small window that you can use, with one condition on. */
export async function live(url, id) {
  const p = await Phone.open();
  try {
    if (id === 'night') await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
    if (id === 'slow') await p.send('Network.emulateNetworkConditions', SLOW);
    if (id === 'old') await p.send('Emulation.setCPUThrottlingRate', { rate: 6 });
    await p.early(spoil, settings(id));
    if (id === 'glasses') {
      chrome.debugger.onEvent.addListener((source, method) => {
        if (source.tabId === p.tab.tabId && method === 'Page.loadEventFired') p.run(doubleText).catch(() => {});
      });
    }
    const { errorText } = await p.send('Page.navigate', { url });
    if (errorText) throw new Error(errorText);
  } catch (error) { await p.close(); throw error; }
  return 'A small window is open. Close it when you have had enough, and keep this tab open until then.';
}
