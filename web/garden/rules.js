// The puzzle's rules. Four things you can see (outline, petals, color and inside) each come whole from one parent, and a win checks the same four.
// It uses only genes, no pictures, so two phones agree. Outside a puzzle, flowers still mix gene by gene, as in genes.js.
import { PARTS, shows, folds, express, step, tidy } from './genes.js';
export const any = l => l[Math.floor(Math.random() * l.length)];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), THREADS = PARTS.indexOf('threads');

// What shows of a flower { g, v }: what's drawn, how strongly each part shows, and its main part.
const seen = new WeakMap();
function look(f) {
  let l = seen.get(f); if (l) return l;
  const now = express(f.g, f.v), w = shows(now), s = w.map((x, i) => (i === THREADS ? 0 : x)), m = Math.max(...s);
  seen.set(f, l = { now, w, main: m > .5 ? s.indexOf(m) : THREADS }); return l;
}

// ---- Mating
const spreadAt = v => { const x = clamp(v / .7); return .12 + .88 * x * x * (3 - 2 * x); };
export const cross = (a, b, surprise = .2) => { const kid = combine(any([a, b]), any([a, b]), any([a, b]), any([a, b])); return Math.random() < surprise ? twist(kid) : kid; };
// One flower, with its outline, petals, color and inside each taken from a flower.
function combine(o, p, c, i) {
  const g = { ...i.g }, A = PARTS[look(i).main], B = PARTS[look(o).main], color = look(c).now;
  if (A !== B) { g[B] = i.g[A]; g[A] = Math.max(.01, Math.max(...PARTS.map(k => i.g[k])) - .5); } // the outline changes kind, and everything inside stays
  g.depth = o.g.depth; g.sharp = o.g.sharp; g.fold = p.g.fold; g.hue = c.g.hue; g.heart = color.heart; g.spread = clamp(.5 + (color.spread - .5) / spreadAt(i.v), 0, .999);
  return { g: tidy(g), v: step(i.v) };
}
// A surprise changes just one of the four things you can see, by enough to notice.
const shift = (x, least, most) => { const d = least + Math.random() * (most - least), up = x + d <= .99, down = x - d >= 0; return up && (!down || Math.random() < .5) ? x + d : down ? x - d : x > .5 ? 0 : .99; };
function twist(f) {
  const g = { ...f.g }, i = Math.floor(Math.random() * 4), n = folds(g);
  if (i === 0) { const k = any(['depth', 'sharp']); g[k] = shift(g[k], .2, .4); }
  if (i === 1) g.fold = (any(n > 6 ? [4, 5, 6] : n > 4 ? [n - 2, n + 2] : [n + 1, n + 2]) - 3 + .5) / 7.99;
  if (i === 2) g.hue = (g.hue + any([-1, 1]) * (.08 + Math.random() * .14) + 1) % 1;
  if (i === 3) {
    const k = any(['layers', 'twist', 'part']);
    if (k !== 'part') g[k] = shift(g[k], .25, .45);
    else { const { main, w } = look(f), p = any(PARTS.filter((_, x) => x !== main)), top = Math.max(...PARTS.map(x => g[x])); g[p] = Math.max(.01, top - (w[PARTS.indexOf(p)] > .4 ? .4 : .06)); }
  }
  return { g: tidy(g), v: f.v };
}

// ---- Matching. Any difference you can spot means no. Loosen these if almost-wins get frustrating.
const turn = (a, b) => { const d = Math.abs(a - b) % 1; return Math.min(d, 1 - d); }, second = e => e.hue + (e.spread - .5) * .75, third = e => e.hue + (e.spread - .5) * 1.275 + (e.heart > .5 ? .45 : .06);
const inside = (l, i) => (l.main === i ? 0 : l.w[i]);
// Up to six petals, the number has to be the same. From seven on they're hard to count, so two more or fewer is fine.
export const petals = (x, y) => (x > 6 && y > 6 ? Math.abs(x - y) <= 2 : x === y);
export function match(a, b) {
  const A = look(a), B = look(b), p = A.now, q = B.now, near = (k, d) => Math.abs(p[k] - q[k]) < d;
  return [A.main === B.main && near('depth', .1) && near('sharp', .15), petals(folds(p), folds(q)), turn(p.hue, q.hue) < .03 && turn(second(p), second(q)) < .05 && turn(third(p), third(q)) < .08, PARTS.every((_, i) => Math.abs(inside(A, i) - inside(B, i)) < .15) && near('layers', .12) && near('twist', .12) && near('wobble', .3)];
}
// A looser check, for two flowers that would look like duplicates side by side.
function resemble(a, b) {
  const A = look(a), B = look(b), p = A.now, q = B.now, near = (k, d) => Math.abs(p[k] - q[k]) < d, x = folds(p), y = folds(q);
  return [A.main === B.main && near('depth', .3) && near('sharp', .5), petals(x, y) || (Math.min(x, y) > 4 && Math.abs(x - y) < 2), turn(p.hue, q.hue) < .075 && turn(second(p), second(q)) < .13, PARTS.every((_, i) => Math.abs(inside(A, i) - inside(B, i)) < .5) && near('layers', .35)];
}
export const same = (a, b) => match(a, b).every(Boolean), alike = (a, b) => resemble(a, b).every(Boolean);
export const covers = (l, to) => { const h = l.map(f => match(f, to)); return [0, 1, 2, 3].every(i => h.some(x => x[i])); };

// Six offspring, none a copy of a parent and no two looking alike. When the parents are too alike for that, the rest get a surprise
// each, and later two. If a winner looks like an almost-win already in the litter, it takes its place, so a win is never blocked.
export function brood(a, b, target, size = 6) {
  const l = [], wins = f => same(f, target);
  for (let q = 0; l.length < size; q++) {
    let kid = cross(a, b, q < 40 ? .2 : 1); if (q > 120) kid = twist(kid); if (q > 300) { l.push(kid); continue; }
    if (same(a, kid) || same(b, kid)) continue; const twins = l.filter(f => alike(f, kid)); if (twins.length && (!wins(kid) || l.some(wins))) continue;
    for (const f of twins) l.splice(l.indexOf(f), 1); l.push(kid);
  }
  return l.map(f => [Math.random(), f]).sort((a, b) => a[0] - b[0]).map(([, f]) => f);
}

// ---- The target. Its four traits come from two to four flowers across both trees. The flower that was sent always gives at least one,
// and neither tree has all four, so each player is needed. When two flowers give everything, the right pick can win on the first try.
// Returns { g, v, many }, where `many` is how many flowers it came from.
// `mine` is the inviter's flowers that came with the invitation, the one sent first. `theirs` is the invited friend's tree.
export const MIX = [.6, .3, .1]; // how often the traits come from two, three or four flowers
export function aim(mine, theirs, mix = MIX) {
  const [sent] = mine, all = [...mine, ...theirs], x = Math.random(), most = x < mix[0] ? 2 : x < mix[0] + mix[1] ? 3 : 4;
  // With too few flowers it settles for fewer. With very similar ones, it accepts a target that looks a bit like a flower you have, and then one that a single tree could grow.
  for (const ease of [0, 1, 2]) for (let many = Math.min(most, all.length); many > 1; many--) {
    const found = [], start = performance.now();
    for (let q = 0; q < 2000 && found.length < 60 && performance.now() - start < (found.length ? 250 : 700); q++) {
      const from = ease > 1 ? [any(mine)] : [sent, any(theirs)]; while (from.length < many) { const f = any(all); if (!from.includes(f)) from.push(f); }
      const give = [...from, ...Array.from({ length: 4 - many }, () => any(from))].map(f => [Math.random(), f]).sort((a, b) => a[0] - b[0]).map(l => l[1]), to = combine(...give);
      if (!give.every((f, i) => match(f, to)[i]) || (ease < 2 && (covers(mine, to) || covers(theirs, to))) || all.some(f => (ease ? same : alike)(f, to))) continue;
      if (many > 2 && theirs.some(f => covers([sent, f], to))) continue; // two would have been enough
      found.push([murky(to, all), to]);
    }
    if (found.length) return { ...found.sort((a, b) => a[0] - b[0])[0][1], many };
  }
  let to; do to = twist(sent); while (all.some(f => same(f, to))); return { ...to, many: 1 }; // every flower is nearly the same, so only a surprise could grow it, and the first litter has it
}
// How many flowers look right for a trait and don't count. Targets with fewer are clearer. A near color misleads the most.
function murky(to, all) {
  const T = look(to).now; let n = 0;
  for (const f of all) { const h = match(f, to), l = resemble(f, to), e = look(f).now; l[1] = Math.abs(folds(e) - folds(T)) < 3; l[2] = turn(e.hue, T.hue) < .09 && turn(second(e), second(T)) < .16; h.forEach((x, i) => { if (!x && l[i]) n += i === 2 ? 5 : 1; }); }
  return n;
}
