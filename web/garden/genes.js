// One flower with five parts. Every gene is 0 to 1, so any two flowers can mix.
// A flower carries all five parts, from back to front, but only its strongest one to three show.
export const PARTS = ['blobs', 'petals', 'threads', 'rings', 'liquid'];
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const SHAPE = ['hue', 'spread', 'heart', 'fold', 'layers', 'depth', 'sharp', 'twist', 'wobble', 'core', 'dense', 'seed'];
const GENES = [...PARTS, ...SHAPE];
// Genes are kept in steps of 1/1296, so a flower looks exactly the same on every phone.
const STEPS = 1296;
const tidy = g => Object.fromEntries(GENES.map(k => [k, Math.max(0, Math.min(STEPS - 1, Math.floor(g[k] * STEPS + 1e-6))) / STEPS]));
export const random = () => tidy(Object.fromEntries(GENES.map(k => [k, Math.random()])));
export const encode = g => GENES.map(k => Math.round(g[k] * STEPS).toString(36).padStart(2, '0')).join('');
export const decode = text => (typeof text === 'string' && text.length === GENES.length * 2 && /^[0-9a-z]+$/.test(text) ? Object.fromEntries(GENES.map((k, i) => [k, parseInt(text.slice(i * 2, i * 2 + 2), 36) / STEPS])) : null);
// A first flower has at least three parts in it, though vitality hides most of them.
export function starter() { let g; do g = random(); while (shows(g).filter(x => x > .25).length < 3); return g; }
// Someone made up, for testing alone.
export const stranger = () => ({ id: 'stranger00', g: starter(), v: Math.round(Math.random() * 30) / 35 });

export const folds = g => 3 + Math.floor(g.fold * 7.99);
// How strongly each part shows. The rest stay hidden, but are still passed on.
export function shows(g) {
  const rank = [...PARTS].sort((a, b) => g[b] - g[a]), most = g[rank[0]];
  return PARTS.map(k => (!g[k] || rank.indexOf(k) > 2 ? 0 : clamp((g[k] - most + .34) / .34)));
}
function nudge(g, k, by) { const d = by * (Math.random() < .5 ? -1 : 1); g[k] = k === 'hue' || k === 'heart' ? (g[k] + d + 1) % 1 : g[k] + d === clamp(g[k] + d) ? g[k] + d : g[k] - d; }
const any = list => list[Math.floor(Math.random() * list.length)];
// Genes are everything a flower could be. Vitality (0 to 1) is how much of that has unfolded.
// Returns what to draw: at 0 just the strongest part, nearly one color, with few petals and a single layer.
export function express(g, v) {
  const e = { ...g }, w = shows(g), rank = [...PARTS].sort((a, b) => g[b] - g[a]), ease = (a, b) => { const x = clamp((v - a) / (b - a)); return x * x * (3 - 2 * x); };
  PARTS.forEach((k, i) => { const r = rank.indexOf(k), much = w[i] * [1, ease(.03, .3), ease(.38, .72)][Math.min(r, 2)]; e[k] = much > 0 ? .65 + .34 * much : 0; });
  e.layers *= ease(-.1, .9); e.dense *= ease(-.05, 1); e.wobble *= v; e.fold *= lerp(.4, 1, ease(0, .7));
  for (const k of ['twist', 'spread']) e[k] = .5 + (g[k] - .5) * lerp(.12, 1, ease(0, .7));
  if (v < .3) e.heart = Math.min(g.heart, .45);
  return e;
}
// Alone: one change you can see at a glance, one small one, and one part grows or fades.
const plain = v => (v > .4 ? ['hue', 'fold', 'depth', 'twist', 'layers', 'spread'] : ['hue', 'fold', 'depth']);
export function mutate(g, v = 1, first = any(plain(v))) {
  const n = { ...g };
  nudge(n, first, (first === 'depth' ? .24 : first === 'layers' || (first === 'fold' && v < .5) ? .26 : .14) + Math.random() * .14); nudge(n, any(SHAPE.filter(k => k !== first)), .06 + Math.random() * .14); const part = any(PARTS.filter(k => g[k])); nudge(n, part, .1 + Math.random() * .16); n[part] = Math.max(.05, n[part]); // it never fades out completely
  return tidy(n);
}
// Three to choose from, each changed in a different way.
export const litter = (g, v) => plain(v).map(k => [Math.random(), k]).sort((a, b) => a[0] - b[0]).slice(0, 3).map(([, k]) => mutate(g, v, k));
// With someone: your symmetry or theirs, your colors or theirs, and each part from either side.
export function mix(mine, theirs) {
  const n = { ...mine }, take = keys => { for (const k of keys) n[k] = clamp(theirs[k] + (Math.random() - .5) * .06, 0, .9999); };
  const strong = PARTS[shows(theirs).indexOf(1)]; // their most striking part always comes across
  for (const k of PARTS) if (k !== strong && theirs[k] && Math.random() < .4) take([k]);
  take([strong]); const [first, second] = PARTS.filter(k => k !== strong).map(k => n[k]).sort((a, b) => b - a);
  n[strong] = Math.max(n[strong], second, first - .12);
  const own = PARTS[shows(mine).indexOf(1)]; n[own] = Math.max(n[own], n[strong] - .12); // and so does yours
  for (const group of [['hue', 'spread', 'heart'], ['fold'], ['layers', 'depth', 'sharp'], ['twist', 'wobble'], ['core', 'dense', 'seed']]) if (Math.random() < .45) take(group);
  return tidy(n);
}
function hsl(h, s, l) { h = ((h % 1) + 1) % 1 * 12; const a = s * Math.min(l, 1 - l); return [0, 8, 4].map(n => { const k = (n + h) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }); }
export function palette(g) {
  const turn = (g.spread - .5) * .75;
  return [hsl(g.hue, .66, .47), hsl(g.hue + turn, .78, .66), hsl(g.hue + turn * 1.7 + (g.heart > .5 ? .45 : .06), .9, .84)];
}
