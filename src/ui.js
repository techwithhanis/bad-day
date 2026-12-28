import { cards, credit, css, esc } from './report.js';

// The one screen used by the terminal app, the Chrome extension and the Android app.
const style = `${css}${cards}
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
.sheet{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;border:0;padding:0;background:#b9c6cc;flex-direction:column}
.sheet[open]{display:flex}.sheet button{align-self:flex-end;margin:12px 16px;padding:10px 18px;border:2px solid #14181b;border-radius:8px;background:none}.sheet iframe{flex:1;border:0;width:100%}
@media(max-width:640px){main{padding:28px 16px 48px}.top{gap:18px}form button{flex:1}article{padding:18px}#runs tr{display:grid;grid-template-columns:64px 1fr;border-top:1px solid #8fa0a8;padding:8px 0}td{border:0;padding:6px 0}td:last-child{grid-column:1/-1;text-align:left;white-space:normal}td:last-child>*{margin:0 18px 0 0!important;padding:8px 0!important;display:inline-block}}
`;

/**
 * backend = { conditions, about, url?, focus?, run(url, on), live(url, id), history(), actions(run), remove(id) }
 * Every part that differs between the three apps lives in the backend.
 */
export function mount(backend) {
  const names = Object.fromEntries(backend.conditions.map((c) => [c.id, c.name]));
  const empty = backend.conditions.map((c) => `<article class="empty" id="c-${c.id}"><div><h2>${esc(c.name)}</h2><p>Not tested yet</p></div><button class="try" data-live="${c.id}">Try it live</button></article>`).join('');
  const sheet = document.createElement('style');
  sheet.textContent = style;
  document.head.append(sheet);
  document.body.innerHTML = `<main>
<div class="top"><h1 id="title">Give your site a bad day.</h1><div class="total" id="total" hidden></div></div>
<form id="form"><input id="url" type="text" inputmode="url" aria-label="Website address" placeholder="your-site.com" autocapitalize="off" autocomplete="url" autocorrect="off" spellcheck="false"><button id="go">Ruin it</button></form>
<p id="status" role="status">${esc(backend.about)}</p>
<section id="grid">${empty}</section>
<div id="past" hidden><h2>Earlier tests</h2><table><tbody id="runs"></tbody></table></div>
<footer>Bad Day is free and <a href="https://github.com/techwithhanis/bad-day" target="_blank" rel="noopener">open source</a>. ${credit}. Got an idea for an app? <a href="https://techwithhanish.com" target="_blank" rel="noopener">We'll build it</a>.</footer></main>`;

  const $ = (id) => document.getElementById(id);
  let tested = '';
  const say = (text, bad) => { $('status').textContent = text; $('status').className = bad ? 'bad' : ''; };
  const change = (now, was) => (was === undefined || was === now ? '' : `${now > was ? '+' : '−'}${Math.abs(now - was)} since last time`);
  if (backend.url) $('url').value = backend.url;
  if (backend.focus) $('url').focus();

  $('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if ($('go').disabled) return;
    const url = $('url').value.trim();
    $('url').blur();
    $('go').disabled = true;
    $('total').hidden = true;
    $('title').textContent = 'Give your site a bad day.';
    $('grid').innerHTML = empty;
    say('Opening the page…');
    try {
      const end = await backend.run(url, {
        begin(id) {
          say(`Testing: ${names[id]}`);
          document.querySelector(`#c-${id} p`).textContent = 'Testing now…';
        },
        result(id, html, was) {
          const old = $(`c-${id}`);
          old.insertAdjacentHTML('afterend', html);
          const card = old.nextElementSibling;
          old.remove();
          card.id = `c-${id}`;
          const n = card.querySelector('.n');
          const text = change(Number(n.textContent), was);
          if (text) n.insertAdjacentHTML('beforeend', `<span class="delta">${text}</span>`);
          card.lastElementChild.insertAdjacentHTML('beforeend', `<button class="try" data-live="${id}">Try it live</button>`);
        },
      });
      tested = url;
      $('title').textContent = end.verdict;
      $('total').innerHTML = `${Number(end.score)}<small> / 100</small>`;
      $('total').hidden = false;
      const text = change(end.score, end.was);
      say(text ? `Done. ${text}.` : 'Done. The report is saved below.');
    } catch (error) {
      say(error.message, true);
      document.querySelectorAll('.empty p').forEach((p) => { p.textContent = 'Not tested yet'; });
    }
    $('go').disabled = false;
    past();
  });

  $('grid').addEventListener('click', async (e) => {
    const id = e.target.dataset.live;
    if (!id) return;
    const url = $('url').value.trim() || tested;
    if (!url) { say('Type a website address first.', true); $('url').focus(); return; }
    if ($('go').disabled) { say('Wait for the test to finish first.', true); return; }
    say(`Opening ${names[id]}…`);
    try { say(await backend.live(url, id)); } catch (error) { say(error.message, true); }
  });

  async function past() {
    const runs = await backend.history().catch(() => []);
    $('past').hidden = !runs.length;
    $('runs').replaceChildren(...runs.slice(0, 30).map((r) => {
      const row = document.createElement('tr');
      const cell = (text, cls) => { const td = row.insertCell(); td.textContent = text; if (cls) td.className = cls; return td; };
      cell(r.score);
      cell(r.url, 'site');
      cell(new Date(r.when).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }), 'when');
      const act = cell('');
      for (const a of [...backend.actions(r), { label: 'Delete', run: async () => { await backend.remove(r.id); past(); } }]) {
        const el = document.createElement(a.href ? 'a' : 'button');
        el.textContent = a.label;
        el.setAttribute('aria-label', `${a.label}: ${r.url}`);
        if (a.href) { el.href = a.href; if (a.download) el.download = a.download; else el.target = '_blank'; el.style.marginLeft = '14px'; }
        else el.onclick = async () => { try { await a.run(); } catch (error) { say(error.message, true); scrollTo(0, 0); } };
        act.append(el);
      }
      return row;
    }));
  }
  past();
  return { say };
}

/** Show a saved report on top of the app. */
export function showReport(html) {
  const box = document.createElement('dialog');
  box.className = 'sheet';
  box.innerHTML = '<button>Close</button><iframe title="Report" sandbox="allow-popups allow-popups-to-escape-sandbox"></iframe>';
  box.querySelector('iframe').srcdoc = html;
  box.querySelector('button').onclick = () => box.close();
  box.onclose = () => box.remove();
  document.body.append(box);
  box.showModal();
}
