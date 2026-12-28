// Pure maths. No browser here, so every number in the report can be unit tested.

export const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/** 100 at or below `best`, 0 at or above `worst`, a straight line between them. */
export const ramp = (value, best, worst) =>
  Math.round(clamp((worst - value) / (worst - best), 0, 1) * 100);

const linear = (c) => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
export const luminance = ([r, g, b]) =>
  0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);

// Daylight on a phone: 10,000 lux on glass that reflects 4% adds about 127 nits
// to every pixel. On a 500 nit screen that is 0.25 of full white.
export const GLARE = 0.25;

/** Contrast between two colours once reflected daylight is added to both. */
export function contrast(a, b, glare = GLARE) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + glare) / (lo + glare);
}
/** Large text stays readable at lower contrast. */
export const washedOut = (t) => contrast(t.color, t.bg) < (t.size >= 24 ? 1.6 : 2);

/** The closest colour that survives daylight and also passes WCAG AA indoors. */
export function readable(t) {
  const target = luminance(t.bg) > 0.35 ? 0 : 255;
  const needed = t.size >= 24 ? 3 : 4.5;
  for (let k = 0; k <= 1; k += 0.02) {
    const color = t.color.map((c) => Math.round(c + (target - c) * k));
    if (!washedOut({ ...t, color }) && contrast(color, t.bg, 0.05) >= needed) return `#${color.map((c) => c.toString(16).padStart(2, '0')).join('')}`;
  }
  return target ? '#ffffff' : '#000000';
}

/** Small seeded random generator, so the same page always gets the same score. */
export function rng(seed = 7) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const normal = (rand) =>
  Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());

const inside = (t, x, y) => x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h;

export const SHAKE = 10; // px, standard deviation of a tap on a moving bus

/** Aim at the middle of every target with a shaky thumb and count what gets hit. */
export function shakyTaps(targets, { tries = 300, shake = SHAKE, seed = 7 } = {}) {
  const rand = rng(seed);
  return targets.map((t) => {
    let hit = 0;
    let wrong = 0;
    const dots = [];
    for (let i = 0; i < tries; i++) {
      const x = t.x + t.w / 2 + normal(rand) * shake;
      const y = t.y + t.h / 2 + normal(rand) * shake;
      const ok = inside(t, x, y);
      if (ok) hit++;
      else if (targets.some((o) => o !== t && inside(o, x, y))) wrong++;
      if (i < 8) dots.push({ x, y, ok });
    }
    return { ...t, hit: hit / tries, wrong: wrong / tries, dots };
  });
}

export const REACH = 0.35; // the top 35% of the screen is out of a one-handed thumb's reach
export const DEAD = 90; // px, dead strip at the bottom of a cracked screen

export const outOfReach = (t, screen) => t.y + t.h / 2 < screen.h * REACH;
export const underCrack = (t, screen) => t.fixed && t.y + t.h / 2 > screen.h - DEAD;

export const share = (part, whole) => (whole ? Math.round((part / whole) * 100) : 100);

export const average = (list) =>
  list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : 0;

export function verdict(score) {
  if (score >= 90) return 'Nothing ruins this one.';
  if (score >= 75) return 'A rough day, but it holds up.';
  if (score >= 55) return 'Some people would give up here.';
  if (score >= 35) return 'A lot of people would give up here.';
  return 'This only works in the office.';
}
