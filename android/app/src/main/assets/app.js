import { CONDITIONS } from './src/conditions.js';
import { localBackend } from './src/local.js';
import { doubleText } from './src/page.js';
import { settings, spoil } from './src/spoil.js';
import { mount } from './src/ui.js';

// Talks to MainActivity.java, which owns the web view with the website in it.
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
  // Android does not let an app slow down the network or processor of a web view.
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
  savePicture: (png) => ask('share', { png }),
})));
