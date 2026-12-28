// Where each flower on the shared tree goes. Everything stays above what it grows from, and off other flowers' stems. No drawing here.
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), UP = -Math.PI / 2;
export const R = 30, KNOT = 14; // room for a flower, and for the knot a pruned one leaves. Knots are drawn smaller, but need space for their stems
// Takes a puzzle's tree, and returns { n, x, y, r, dir, up, kids } for each, where `dir` is the way its stems set off.
export function layout(tree) {
  const l = tree.map(n => ({ n, r: n.on ? R : KNOT, lean: (n.i * 7919 % 13) / 13, kids: [] })), by = new Map(l.map(o => [o.n.i, o])); for (const o of l) { o.up = by.get(o.n.up); o.up?.kids.push(o); }
  // Branches start fanned out, with more room for the ones that fork more.
  const ends = o => (o.ends = o.kids.length ? o.kids.reduce((s, k) => s + ends(k), 0) : 1);
  const set = (o, x, y, dir) => {
    Object.assign(o, { x, y }); const wide = Math.min(2.5, .95 * (o.ends - 1)); let from = -wide / 2;
    for (const k of o.kids) { const share = wide * k.ends / o.ends, d = o.kids.length === 1 ? dir + (k.lean < .5 ? -.5 : .5) : dir + from + share / 2, a = d + (UP - d) * .36, L = o.r + k.r + 14; from += share; set(k, x + Math.cos(a) * L, y + Math.sin(a) * L, a); }
  };
  l.filter(o => !o.up).forEach((o, i) => { ends(o); set(o, i * 80, 0, UP); });
  // Then they push each other apart, while stems keep their length and always rise.
  const push = (o, x, y) => { if (o.up) { o.x += x; o.y += y; } };
  for (let q = 0; q < 300; q++) {
    for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) { const a = l[i], b = l[j], dx = a.x - b.x || .1, dy = a.y - b.y, d = Math.hypot(dx, dy) || .1, want = a.r + b.r + 9; if (d < want) { const f = (want - d) / d * .42; push(a, dx * f, dy * f); push(b, -dx * f, -dy * f); } }
    if (q < 240) for (const o of l) if (o.up) for (const c of l) {
      const u = o.up; if (c === o || c === u) continue; const ex = o.x - u.x, ey = o.y - u.y, t = clamp(((c.x - u.x) * ex + (c.y - u.y) * ey) / (ex * ex + ey * ey || 1), 0, 1), dx = c.x - u.x - ex * t || .1, dy = c.y - u.y - ey * t, d = Math.hypot(dx, dy) || .1, want = c.r + 5;
      if (d < want) { const f = (want - d) / d * .35; push(c, dx * f, dy * f); push(o, -dx * f * t, -dy * f * t); }
    }
    for (const o of l) if (o.up) { const u = o.up, dx = o.x - u.x, dy = o.y - u.y, d = Math.hypot(dx, dy) || .1, L = o.r + u.r + 14, f = (clamp(d, L * .9, L * 2) - d) / d * .5; o.x += dx * f; o.y = Math.min(o.y + dy * f, u.y - L * .3); }
  }
  for (const o of l) o.dir = o.up ? (Math.atan2(o.y - o.up.y, o.x - o.up.x) + UP) / 2 : UP;
  return l;
}
