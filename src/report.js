import { rng, REACH, DEAD } from './score.js';

export const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const size = (r) => r.screen || { w: 390, h: 844 };

/** A crack that starts in one corner and splits as it goes. Same crack every time. */
export function crack() {
  const rand = rng(23);
  const lines = [];
  const grow = (x, y, angle, length, width) => {
    let d = `M${x} ${y}`;
    for (let i = 0; i < length; i++) {
      angle += (rand() - 0.5) * 0.7;
      x += Math.cos(angle) * (18 + rand() * 26);
      y += Math.sin(angle) * (18 + rand() * 26);
      d += `L${x.toFixed(0)} ${y.toFixed(0)}`;
      if (width > 0.8 && rand() < 0.42) grow(x, y, angle + (rand() < 0.5 ? -0.9 : 0.9), length * 0.55, width * 0.6);
    }
    lines.push(`<path d="${d}" stroke="#000" stroke-opacity=".5" stroke-width="${width + 1.6}"/><path d="${d}" stroke="#fff" stroke-width="${width}"/>`);
  };
  for (let i = 0; i < 9; i++) grow(318, 150, (i / 9) * Math.PI * 2 + rand() * 0.4, 13, 1.7);
  return `<g fill="none" stroke-linejoin="bevel">${lines.join('')}</g>`;
}
const box = (t, colour) =>
  `<rect x="${t.x - 3}" y="${t.y - 3}" width="${t.w + 6}" height="${t.h + 6}" rx="6" fill="${colour}" fill-opacity=".22" stroke="${colour}" stroke-width="3"/>`;

const RED = '#e4231b';
const overlays = {
  sun: () => `<div class="layer" style="background:#fff;opacity:.42"></div><div class="layer" style="background:radial-gradient(circle at 78% 16%,#fff 0 8%,rgba(255,255,255,.82) 20%,rgba(255,255,255,0) 58%)"></div>`,
  bus: (r) => `<img alt="" class="layer" style="opacity:.4;transform:translate(7px,-9px)" src="data:image/jpeg;base64,${r.image}"><img alt="" class="layer" style="opacity:.3;transform:translate(-6px,11px)" src="data:image/jpeg;base64,${r.image}">
    <svg class="layer" viewBox="0 0 ${size(r).w} ${size(r).h}">${r.dots.map((d) => `<circle cx="${d.x.toFixed(1)}" cy="${d.y.toFixed(1)}" r="5" fill="${d.ok ? '#0b7a4b' : RED}" stroke="#fff" stroke-width="1.5"/>`).join('')}</svg>`,
  hand: (r) => `<svg class="layer" viewBox="0 0 ${size(r).w} ${size(r).h}"><rect width="${size(r).w}" height="${size(r).h * REACH}" fill="#14181b" fill-opacity=".45"/><path d="M0 ${size(r).h * REACH}H${size(r).w}" stroke="#fff" stroke-width="3" stroke-dasharray="10 8"/>${r.boxes.map((b) => box(b, RED)).join('')}</svg>`,
  crack: (r) => `<svg class="layer" viewBox="0 0 ${size(r).w} ${size(r).h}"><rect y="${size(r).h - DEAD}" width="${size(r).w}" height="${DEAD}" fill="#0c0d0f" fill-opacity=".88"/>${Array.from({ length: Math.ceil(size(r).w / 47) }, (_, i) => `<rect x="${i * 47 + 8}" y="${size(r).h - DEAD}" width="${1 + (i % 3)}" height="${DEAD}" fill="${['#3df06b', '#e93cf0', '#4db4ff'][i % 3]}" fill-opacity=".8"/>`).join('')}${r.boxes.map((b) => box(b, RED)).join('')}${crack()}</svg>`,
  slow: (r) => (r.blank || !r.image ? '<div class="layer wait"><i></i>Still loading</div>' : ''),
  old: (r) => `<div class="layer" style="background:#10151a;opacity:.5"></div>${r.frozen >= 50 ? `<div class="layer stuck"><b>${(r.frozen / 1000).toFixed(1)} s</b>frozen</div>` : ''}`,
  glasses: () => '',
  night: (r) => `<div class="layer" style="box-shadow:inset 0 0 90px rgba(0,0,0,${(0.75 - r.light * 0.6).toFixed(2)})"></div>`,
};
const phone = (r) =>
  `<div class="phone ${r.id}" style="width:${size(r).w}px;height:${size(r).h}px;${r.id === 'night' ? `box-shadow:0 0 0 7px #14181b,0 0 ${Math.round(r.light * 90)}px ${Math.round(r.light * 26)}px #fff` : ''}"><div class="screen">${r.image ? `<img alt="" class="layer" src="data:image/jpeg;base64,${r.image}">` : ''}${overlays[r.id](r)}</div></div>`;

export const css = `
*{box-sizing:border-box;margin:0}
body{font:17px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#14181b;background:#b9c6cc;-webkit-text-size-adjust:100%}
.phone{border-radius:44px;background:#14181b;box-shadow:0 0 0 7px #14181b}
.screen{position:relative;width:100%;height:100%;border-radius:38px;overflow:hidden;background:#fff}
.layer{position:absolute;inset:0;width:100%;height:100%;display:block}
.glasses .screen>img{filter:blur(1.6px)}
.wait,.stuck{display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:22px;color:#59646b}
.wait{background:#fff;gap:20px}.wait i{width:46px;height:46px;border-radius:50%;border:5px solid #d5dcdf;border-top-color:#59646b}
.stuck{color:#fff;font-size:26px}.stuck b{font-size:84px;line-height:1;letter-spacing:-.04em}
.fit{position:relative}.fit>.phone{transform-origin:0 0;position:absolute;left:7px;top:7px}`;
const fitted = (r, width) => {
  const { w, h } = size(r);
  const k = width / (w + 14);
  return `<div class="fit" style="width:${width}px;height:${(h + 14) * k}px"><div style="transform:scale(${k});transform-origin:0 0;padding:7px;width:${w + 14}px">${phone(r)}</div></div>`;
};

export const host = (url) => { try { const u = new URL(url); return u.protocol === 'file:' ? u.pathname.split('/').pop() : u.host; } catch { return url; } };

export const cards = `
section{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,520px),1fr));gap:20px}
article{background:#eef2f3;border-radius:14px;padding:24px;display:grid;grid-template-columns:182px 1fr;gap:24px;overflow:hidden}
article.night{background:#14181b;color:#eef2f3}
h2{font-size:24px;line-height:1.15;letter-spacing:-.02em}.n{font-size:52px;line-height:1;font-weight:800;letter-spacing:-.05em;margin:10px 0 12px}
.low{color:#b8150e}.night .low{color:#ff7a70}ul{padding-left:18px;margin-top:12px;font-size:15px}li{overflow-wrap:anywhere;margin-top:5px}.note{font-size:14px;margin-top:12px;opacity:.75}
.fix{margin-top:14px;padding-top:12px;border-top:1px solid #c3cfd4;font-size:15px}.night .fix{border-color:#3a444a}.fix b{margin-right:4px}
@media(max-width:520px){article{grid-template-columns:1fr}}`;
export const article = (r) => `<article class="${r.id}">${fitted(r, 182)}<div><h2>${esc(r.name)}</h2><div class="n ${r.score < 55 ? 'low' : ''}">${r.score}</div><p>${esc(r.says)}</p>${r.items.length ? `<ul>${r.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>` : ''}${r.fix ? `<p class="fix"><b>Fix</b> ${esc(r.fix)}</p>` : ''}${r.note ? `<p class="note">${esc(r.note)}</p>` : ''}</div></article>`;
export const credit = 'Made by <a href="https://github.com/techwithhanis" target="_blank" rel="noopener">Shilpa Rani</a>, <a href="https://techwithhanish.com" target="_blank" rel="noopener">Tech With Hanish</a>';

export function page(report) {
  const { score, verdict, results, url } = report;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bad Day: ${esc(host(url))}, ${score}/100</title><style>${css}
main{max-width:1180px;margin:auto;padding:56px 24px 80px}
h1{font-size:clamp(40px,8vw,92px);line-height:.95;letter-spacing:-.045em;font-weight:800;max-width:11ch;text-wrap:balance}
.top{display:flex;flex-wrap:wrap;gap:32px;justify-content:space-between;align-items:flex-end;margin-bottom:56px}
.total{font-size:clamp(72px,12vw,150px);line-height:.8;font-weight:800;letter-spacing:-.06em}.total small{font-size:24px;letter-spacing:0;font-weight:500}
.site{overflow-wrap:anywhere;margin-top:18px}
${cards}
footer{margin-top:48px;font-size:15px}a{color:inherit}
</style><main><div class="top"><div><h1>${esc(verdict)}</h1><p class="site">${esc(url)}</p></div><div class="total">${score}<small> / 100</small></div></div><section>${results.map(article).join('')}</section><footer>Tested with <a href="https://github.com/techwithhanis/bad-day" target="_blank" rel="noopener">Bad Day</a>. ${credit}. These are simulations with fixed settings, not a replacement for testing with real people.</footer></main></html>`;
}

export function card(report) {
  const width = 1488 / report.results.length - 24;
  const wide = Math.min(width, 162);
  return `<!doctype html><meta charset="utf-8"><style>${css}
body{width:1600px;height:900px;padding:52px 56px;overflow:hidden}
.head{display:flex;justify-content:space-between;align-items:flex-end;height:210px}
h1{font-size:88px;line-height:.95;letter-spacing:-.045em;font-weight:800;max-width:1080px;text-wrap:balance}
.total{font-size:190px;line-height:.78;font-weight:800;letter-spacing:-.06em}.total small{font-size:32px;letter-spacing:0;font-weight:500}
.row{display:flex;justify-content:${report.results.length > 6 ? 'space-between' : 'flex-start;gap:70px'};margin-top:58px}
.row>div{width:${wide}px}.row p{font-size:20px;line-height:1.2;margin-top:16px;font-weight:600}.row b{display:block;font-size:42px;letter-spacing:-.04em;line-height:1.1}
.low{color:#b8150e}.foot{position:absolute;left:56px;right:56px;bottom:36px;font-size:22px;display:flex;justify-content:space-between}</style>
<div class="head"><h1>${esc(report.verdict)}</h1><div class="total">${report.score}<small> / 100</small></div></div>
<div class="row">${report.results.map((r) => `<div>${fitted(r, wide)}<p><b class="${r.score < 55 ? 'low' : ''}">${r.score}</b>${esc(r.name)}</p></div>`).join('')}</div>
<div class="foot"><span>${esc(host(report.url)).slice(0, 60)}</span><span>Bad Day by Tech With Hanish &nbsp; github.com/techwithhanis/bad-day</span></div>`;
}

/** The result without pictures. */
export const summary = (report) => ({
  ...report,
  results: report.results.map(({ id, name, score, says, items, fix }) => ({ id, name, score, says, items, fix })),
});

/** A small picture of the score for a README. */
export function badge(score) {
  const value = `${score}/100`;
  const left = 62;
  const right = 14 + value.length * 7;
  const colour = score >= 75 ? '#0b7a4b' : score >= 55 ? '#8a5a00' : '#b8150e';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${left + right}" height="20" role="img" aria-label="Bad Day score: ${value}"><title>Bad Day score: ${value}</title><rect width="${left + right}" height="20" rx="4" fill="#14181b"/><path d="M${left} 0h${right - 4}a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H${left}z" fill="${colour}"/><g fill="#fff" font-family="Verdana,DejaVu Sans,sans-serif" font-size="11" text-anchor="middle"><text x="${left / 2}" y="14">bad day</text><text x="${left + right / 2}" y="14">${value}</text></g></svg>\n`;
}
