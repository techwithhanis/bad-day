import { mount } from './ui.js';

// Backend for the terminal app: everything is done by the server in app.js.
const gone = () => { throw new Error('Bad Day is not running any more. Start it again in the terminal.'); };
const post = async (path, data) => {
  const res = await fetch(`${path}?${new URLSearchParams(data)}`, { method: 'POST' }).catch(gone);
  if (!res.ok) throw new Error((await res.json()).error);
  return res;
};

mount({
  conditions: JSON.parse(document.body.dataset.conditions),
  about: 'Eight bad conditions. It takes about 20 seconds, and the results stay on this computer.',
  focus: true,
  async run(url, on) {
    const res = await post('run', { url });
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let rest = '';
    for (;;) {
      const { value, done } = await reader.read().catch(gone);
      if (done) throw new Error('The test stopped early. Try again.');
      const lines = (rest + value).split('\n');
      rest = lines.pop();
      for (const line of lines) {
        const m = JSON.parse(line);
        if (m.error) throw new Error(m.error);
        if (m.begin) on.begin(m.begin);
        if (m.html) on.result(m.id, m.html, m.was);
        if (m.done) return m;
      }
    }
  },
  async live(url, id) {
    await post('live', { url, id });
    return 'A new window is open. Close it when you have had enough.';
  },
  history: () => fetch('runs').then((r) => r.json()),
  actions: (r) => [
    { label: 'Report', href: `runs/${r.id}/report.html` },
    { label: 'Save picture', href: `runs/${r.id}/card.png`, download: 'bad-day.png' },
  ],
  remove: (id) => fetch(`runs/${id}`, { method: 'DELETE' }),
});
