import { cards, credit, css, esc } from './report.js';

export const screen = (conditions) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bad Day</title><style>${css}${cards}
main{max-width:1180px;margin:auto;padding:48px 24px 64px}
.top{display:grid;grid-template-columns:1fr auto;gap:24px 40px;align-items:end;margin-bottom:28px}
h1{font-size:clamp(40px,7vw,84px);line-height:.95;letter-spacing:-.045em;font-weight:800;max-width:13ch;text-wrap:balance}
.total{font-size:clamp(72px,11vw,140px);line-height:.8;font-weight:800;letter-spacing:-.06em;font-variant-numeric:tabular-nums}.total small{font-size:24px;letter-spacing:0;font-weight:500}
form{display:flex;gap:10px;flex-wrap:wrap}
input{flex:1 1 280px;min-width:0;font:inherit;font-size:20px;padding:15px 18px;border:2px solid #14181b;border-radius:10px;background:#fff;color:#14181b}
button{font:inherit;font-weight:600;cursor:pointer;color:inherit}
form button{font-size:20px;padding:15px 26px;border:2px solid #14181b;border-radius:10px;background:#14181b;color:#fff}form button:disabled{opacity:.55;cursor:default}
:focus-visible{outline:3px solid #0b57d0;outline-offset:3px}
#status{min-height:28px;margin:14px 0 30px}#status.bad{color:#8f0d07;font-weight:600}
article{align-content:start}.empty{grid-template-columns:1fr auto;align-items:center}.empty p{color:#59646b}.empty .try{margin:0}
.try{margin-top:16px;padding:9px 14px;border:2px solid currentColor;border-radius:8px;background:none;font-size:15px}
.delta{font-size:16px;font-weight:600;letter-spacing:0;margin-left:10px;vertical-align:middle}
#past{margin-top:56px}a{color:inherit}footer{margin-top:48px;font-size:15px}#past h2{margin-bottom:12px}
table{width:100%;border-collapse:collapse}td{padding:12px 12px 12px 0;border-top:1px solid #8fa0a8;vertical-align:baseline}td:first-child{font-weight:800;font-size:24px;letter-spacing:-.03em;width:64px}td.site{overflow-wrap:anywhere}td:last-child{text-align:right;white-space:nowrap;padding-right:0}
td button{border:0;background:none;padding:6px 0 6px 14px;text-decoration:underline;font-weight:400}td a{padding:6px 0}
[hidden]{display:none!important}
@media(max-width:640px){.top{grid-template-columns:1fr}td.when{display:none}}
</style><main>
<div class="top"><h1 id="title">Give your site a bad day.</h1><div class="total" id="total" hidden></div></div>
<form id="form"><input id="url" aria-label="Website address" placeholder="your-site.com or localhost:3000" autocapitalize="off" autocomplete="url" spellcheck="false" autofocus><button id="go">Ruin it</button></form>
<p id="status" role="status">Eight bad conditions. It takes about 20 seconds, and the results stay on this computer.</p>
<section id="grid">${conditions.map((c) => `<article class="empty" id="c-${c.id}"><div><h2>${esc(c.name)}</h2><p>Not tested yet</p></div><button class="try" data-live="${c.id}">Try it live</button></article>`).join('')}</section>
<div id="past" hidden><h2>Earlier tests</h2><table><tbody id="runs"></tbody></table></div>
<footer>Bad Day is free and <a href="https://github.com/techwithhanis/bad-day" target="_blank" rel="noopener">open source</a>. ${credit}. Got an idea for an app? <a href="https://techwithhanish.com" target="_blank" rel="noopener">We'll build it</a>.</footer>
</main><script>
const $ = (id) => document.getElementById(id);
const grid = $('grid').innerHTML;
const names = ${JSON.stringify(Object.fromEntries(conditions.map((c) => [c.id, c.name])))};
let tested = '';
const say = (text, bad) => { $('status').textContent = text; $('status').className = bad ? 'bad' : ''; };
const delta = (now, was) => {
  if (was === undefined || was === now) return null;
  const s = document.createElement('span');
  s.className = 'delta';
  s.textContent = (now > was ? '+' : '−') + Math.abs(now - was) + ' since last time';
  return s;
};
const post = (path, data) => fetch(path + '?' + new URLSearchParams(data), { method: 'POST' });

$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const url = $('url').value.trim();
  $('go').disabled = true;
  $('total').hidden = true;
  $('title').textContent = 'Give your site a bad day.';
  $('grid').innerHTML = grid;
  say('Opening the page…');
  try {
    const res = await post('run', { url });
    if (!res.ok) throw new Error((await res.json()).error);
    tested = url;
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
    let rest = '', finished = false;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      const lines = (rest + value).split('\\n');
      rest = lines.pop();
      for (const l of lines) {
        const m = JSON.parse(l);
        if (m.error) throw new Error(m.error);
        if (m.begin) { say('Testing: ' + names[m.begin]); document.querySelector('#c-' + m.begin + ' p').textContent = 'Testing now…'; }
        if (m.html) {
          const old = $('c-' + m.id);
          old.insertAdjacentHTML('afterend', m.html);
          const card = old.nextElementSibling;
          old.remove();
          card.id = 'c-' + m.id;
          const n = card.querySelector('.n');
          const d = delta(Number(n.textContent), m.was);
          if (d) n.append(d);
          const b = document.createElement('button');
          b.className = 'try'; b.dataset.live = m.id; b.textContent = 'Try it live';
          card.lastElementChild.append(b);
        }
        if (m.done) {
          finished = true;
          $('title').textContent = m.verdict;
          $('total').innerHTML = m.score + '<small> / 100</small>';
          $('total').hidden = false;
          const d = delta(m.score, m.was);
          say(d ? 'Done. ' + d.textContent + '.' : 'Done. The report is saved below.');
        }
      }
    }
    if (!finished) throw new Error('The test stopped early. Try again.');
  } catch (error) {
    say(error.message === 'Failed to fetch' ? 'Bad Day is not running any more. Start it again in the terminal.' : error.message, true);
  }
  $('go').disabled = false;
  past();
});

$('grid').addEventListener('click', async (e) => {
  const id = e.target.dataset.live;
  if (!id) return;
  const url = $('url').value.trim() || tested;
  if (!url) { say('Type a website address first.', true); $('url').focus(); return; }
  say('Opening a window with ' + names[id] + '…');
  const res = await post('live', { url, id }).catch(() => null);
  if (res?.ok) say('A new window is open. Close it when you have had enough.');
  else say(res ? (await res.json()).error : 'Bad Day is not running any more. Start it again in the terminal.', true);
});

async function past() {
  const runs = await fetch('runs').then((r) => r.json()).catch(() => []);
  $('past').hidden = !runs.length;
  $('runs').replaceChildren(...runs.slice(0, 30).map((r) => {
    const row = document.createElement('tr');
    const cell = (text, cls) => { const td = row.insertCell(); td.textContent = text; if (cls) td.className = cls; return td; };
    cell(r.score);
    cell(r.url, 'site');
    cell(new Date(r.when).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }), 'when');
    const act = cell('');
    const link = (text, file, save) => { const a = document.createElement('a'); a.href = 'runs/' + r.id + '/' + file; a.textContent = text; if (save) a.download = 'bad-day.png'; else a.target = '_blank'; a.style.marginLeft = '14px'; act.append(a); };
    link('Report', 'report.html');
    link('Save picture', 'card.png', true);
    const b = document.createElement('button');
    b.textContent = 'Delete';
    b.setAttribute('aria-label', 'Delete the test of ' + r.url);
    b.onclick = async () => { await fetch('runs/' + r.id, { method: 'DELETE' }); past(); };
    act.append(b);
    return row;
  }));
}
past();
</script></html>`;
