import { CONDITIONS } from './conditions.js';
import { localBackend, toPng } from './local.js';
import { doubleText } from './page.js';
import { settings, spoil } from './spoil.js';
import { mount } from './ui.js';

// The Android and iPhone apps. Talks to MainActivity.java or ViewController.swift,
// which own the web view with the website in it.
let last = 0;
const waiting = new Map();
const ask = (what, data = {}) => new Promise((ok, no) => {
  waiting.set(++last, { ok, no });
  window.Phone.ask(last, what, JSON.stringify(data));
});
const settle = (id, how, value) => { waiting.get(id)?.[how](value); waiting.delete(id); };
const call = (fn, arg) => `(${fn})(${arg === undefined ? '' : JSON.stringify(arg)})`;
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

const driver = {
  // Phones do not let an app slow down the network or processor of a web view.
  skips: ['slow', 'old'],
  local: (fn, arg) => fn(arg),
  async open(url, { wait, dark }) {
    await ask('open', { url, dark: !!dark });
    await sleep(wait);
    return {
      async run(fn, arg) {
        const value = await ask('run', { script: call(fn, arg) });
        if (value === null) throw new Error('The page could not be measured.');
        return value;
      },
      shot: () => ask('shot'),
      close: () => ask('close'),
    };
  },
  end: () => ask('close'),
};

const ui = {};
window.badDay = {
  answer: (id, value) => settle(id, 'ok', value),
  fail: (id, message) => settle(id, 'no', new Error(message)),
  liveClosed: () => ui.say?.(''),
  shared(url) { const box = document.getElementById('url'); if (box) { box.value = url; scrollTo(0, 0); } },
  back() { const sheet = document.querySelector('dialog'); sheet?.close(); return !!sheet; },
};

const url = await ask('ready');
Object.assign(ui, mount(localBackend(driver, {
  about: 'Six bad conditions, on this phone’s own screen. It takes about 10 seconds, and the results stay on this phone.',
  url,
  async live(site, id) {
    const script = `${call(spoil, settings(id))};${id === 'glasses' ? call(doubleText) : ''}`;
    try { await ask('live', { url: site, dark: id === 'night', name: CONDITIONS[id].name, script }); } catch (error) { await ask('stopLive'); throw error; }
    return '';
  },
  // Safari will not hand over a picture drawn from HTML, so the iPhone app draws it itself.
  savePicture: async (html) => ask('share', window.Phone.draws ? { html } : { png: await toPng(html) }),
})));
