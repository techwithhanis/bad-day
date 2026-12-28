// These functions run inside the page being tested. Each must be self-contained.

/** Every visible piece of text and every tap target, in document coordinates. */
export function collect() {
  const parse = (s) => {
    const n = (s.match(/[\d.]+/g) || []).map(Number);
    return s.startsWith('rgb') && n.length >= 3 ? [n[0], n[1], n[2], n[3] ?? 1] : null;
  };
  const over = (top, under) =>
    [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3]));
  const visible = (el) =>
    el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true });
  const clean = (s) => {
    const t = (s || '').replace(/\s+/g, ' ').trim();
    return t.length > 60 ? `${t.slice(0, 57).trimEnd()}…` : t;
  };
  // On phones innerWidth grows when a page overflows, so measure the layout width.
  const width = document.documentElement.clientWidth;
  const height = innerHeight;

  const background = (el) => {
    const layers = [];
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.backgroundImage !== 'none') return null; // a photo or gradient: cannot judge
      const c = parse(cs.backgroundColor);
      if (!c) return null;
      if (c[3] > 0) layers.push(c);
      if (c[3] === 1) break;
    }
    return layers.reverse().reduce((under, top) => over(top, under), [255, 255, 255]);
  };

  const texts = [];
  let skipped = 0;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode() && texts.length < 1500) {
    const text = clean(walker.currentNode.data);
    const el = walker.currentNode.parentElement;
    if (!text || !el || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(el.tagName) || !visible(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(walker.currentNode);
    const r = range.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.right <= 0 || r.left >= width) continue;
    const cs = getComputedStyle(el);
    const bg = background(el);
    const ink = parse(cs.color);
    if (!bg || !ink) { skipped++; continue; }
    texts.push({
      text, length: walker.currentNode.data.trim().length, size: parseFloat(cs.fontSize),
      color: over(ink, bg), bg, x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height,
    });
  }

  const selector = 'a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button],[role=link],[onclick]';
  const targets = [];
  for (const el of document.querySelectorAll(selector)) {
    if (el.disabled || el.parentElement?.closest(selector) || !visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4 || r.right <= 0 || r.left >= width) continue;
    let fixed = false;
    for (let e = el; e && !fixed; e = e.parentElement) fixed = getComputedStyle(e).position === 'fixed';
    targets.push({
      label: clean(el.getAttribute('aria-label') || el.innerText || el.placeholder || el.title || el.querySelector('img')?.alt) || `<${el.tagName.toLowerCase()}>`,
      x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height, fixed,
    });
    if (targets.length >= 400) break;
  }
  return { title: document.title, texts, targets, skipped, screen: { w: width, h: height } };
}

/** Double all text, then list the text that is now cut off and was not before. */
export function doubleText() {
  const nodes = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const el = walker.currentNode.parentElement;
    if (walker.currentNode.data.trim() && el && !/^(SCRIPT|STYLE|NOSCRIPT)$/.test(el.tagName) &&
      el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) nodes.push(walker.currentNode);
  }
  const cutOff = (node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    const r = range.getBoundingClientRect();
    if (!r.width) return false;
    for (let e = node.parentElement; e && e !== document.body; e = e.parentElement) {
      const cs = getComputedStyle(e);
      const box = e.getBoundingClientRect();
      if (/hidden|clip/.test(cs.overflowX) && (r.right > box.right + 3 || r.left < box.left - 3)) return true;
      if (/hidden|clip/.test(cs.overflowY) && (r.bottom > box.bottom + 3 || r.top < box.top - 3)) return true;
    }
    return false;
  };
  const wide = () => document.scrollingElement.scrollWidth > document.documentElement.clientWidth + 4;
  const before = nodes.map(cutOff);
  const wideBefore = wide();
  const sizes = [...document.body.querySelectorAll('*')].map((el) => {
    const cs = getComputedStyle(el);
    return [el, parseFloat(cs.fontSize), parseFloat(cs.lineHeight)];
  });
  for (const [el, size, line] of sizes) {
    if (!el.style) continue;
    el.style.setProperty('font-size', `${size * 2}px`, 'important');
    if (line) el.style.setProperty('line-height', `${line * 2}px`, 'important');
  }
  const lost = [];
  let total = 0;
  nodes.forEach((n, i) => {
    const length = n.data.trim().length;
    total += length;
    if (cutOff(n) && !before[i]) {
      const text = n.data.replace(/\s+/g, ' ').trim();
      lost.push({ text: text.length > 60 ? `${text.slice(0, 57).trimEnd()}…` : text, length });
    }
  });
  return { total, lost, sideways: wide() && !wideBefore };
}

/** Average light of a screenshot, 0 for black and 1 for white. Runs in any browser page. */
export async function brightness(src) {
  const img = new Image();
  img.src = `data:image/jpeg;base64,${src}`;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = 60;
  c.height = 130;
  const g = c.getContext('2d');
  g.drawImage(img, 0, 0, 60, 130);
  const d = g.getImageData(0, 0, 60, 130).data;
  const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  let n = 0;
  for (let i = 0; i < d.length; i += 4) n += 0.2126 * lin(d[i]) + 0.7152 * lin(d[i + 1]) + 0.0722 * lin(d[i + 2]);
  return n / (d.length / 4);
}

/** Remember every moment the page froze. Must start before the page does. */
export function watchFreezes() {
  window.__badDay = [];
  new PerformanceObserver((l) => window.__badDay.push(...l.getEntries().map((e) => e.duration)))
    .observe({ type: 'longtask', buffered: true });
}
