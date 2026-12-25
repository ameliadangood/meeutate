// Lays out the tree and draws it. Leaves are open flowers. Everything below them has closed into a ring.
import { palette, express } from './genes.js';
import { draw as drawFlower } from './flower.js';
const TAU = Math.PI * 2, UP = -Math.PI / 2, STEP = 40;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const CLOSE = 30, KIN = 8, BUD = 15, BIG = 1.6; // up close: how big the flower and its neighbors are. BUD is a ring opened on the tree, and BIG is the most a tree is enlarged
const ink = (v, a) => `rgba(${v.map(x => Math.round(x * 255))},${clamp(a)})`, PALE = [.93, .95, .98];

export function makeTree(canvas, getNodes) {
  const c = canvas.getContext('2d'), halos = {}, look = new WeakMap();
  let box = { w: 1, h: 1 }, dpr = 1, fit = { s: 1.5, x: 0, y: 0 }, fresh = true, zoom = { z: 1, x: 0, y: 0 }, moving = true, size = 0, big = 0, tall = 1, root = 26, view = { S: 1, x: 0, y: 0 }, who = null, cam = null, close = 0, eye = .44, turn = 0, breeze = 0, then = 0;
  // What is only needed for drawing is kept apart from what is saved.
  const of = n => { let v = look.get(n); if (!v) look.set(n, v = { vx: 0, vy: 0, born: -9, q: null, qv: 0, acc: 0, seed: Math.random() * 6, bloom: n.kids.length ? 0 : 1, size: 1, depth: 0, now: express(n.g, n.v), colors: palette(express(n.g, n.v)), sx: n.x, sy: n.y }); return v; };
  // The fewer flowers there are, the bigger they get. Branches spread out to make room.
  function measure() { const nodes = getNodes(); size = 24 * clamp(9.5 / Math.sqrt(nodes.filter(n => !n.kids.length).length), 1.5, 2.3); for (const n of nodes) { of(n).size = 1; of(n).depth = n.parent ? of(n.parent).depth + 1 : 0; } for (let i = nodes.length - 1; i > 0; i--) of(nodes[i].parent).size += of(nodes[i]).size; }

  // Branch toward whichever side has the most room.
  function direction(parent, withSomeone) {
    const room = a => { const x = parent.x + Math.cos(a) * STEP * 2.6, y = parent.y + Math.sin(a) * STEP * 2.6; return Math.min(...getNodes().map(n => Math.hypot(n.x - x, n.y - y))) - (y > -10 ? 90 : 0); };
    if (withSomeone && parent.kids.length) return [-.95, -.6, .6, .95].map(t => parent.dir + t).sort((a, b) => room(b) - room(a))[0];
    return lerp(parent.dir + (Math.random() - .5) * .34, UP, .16);
  }
  // Every step of a stem is the same length. A flower's stem is longer by the part it hides.
  const reach = n => (n.kids.length ? STEP : size + 20);
  function settle() {
    const nodes = getNodes(), near = new Map(), R = size, pair = Math.max(STEP * 1.6, R * 2.2), lone = Math.max(STEP * 1.25, R * 1.25), cell = Math.max(pair, lone), spot = (a, b) => a * 65536 + b; let most = 0; // only look at what's close by
    for (const n of nodes) { const k = spot(Math.floor(n.x / cell), Math.floor(n.y / cell)); near.get(k)?.push(n) ?? near.set(k, [n]); }
    for (const n of nodes) {
      if (!n.parent) continue;
      const p = n.parent, v = of(n), L = reach(n);
      let fx = (p.x + Math.cos(n.dir) * L - n.x) * .09, fy = (p.y + Math.sin(n.dir) * L - n.y) * .09;
      const cx = Math.floor(n.x / cell), cy = Math.floor(n.y / cell);
      for (let q = 0; q < 9; q++) for (const o of near.get(spot(cx - 1 + q % 3, cy - 1 + Math.floor(q / 3))) ?? []) {
        if (o === n || o === p || o.parent === n) continue;
        const dx = n.x - o.x, dy = n.y - o.y, d = Math.hypot(dx, dy) || .1, want = n.kids.length && o.kids.length ? STEP * 1.25 : n.kids.length || o.kids.length ? lone : pair;
        if (d < want) { const f = (want - d) / d * (want === pair ? .1 : .05); fx += dx * f; fy += dy * f; }
      }
      v.vx = (v.vx + fx) * .72; v.vy = (v.vy + fy) * .72;
    }
    for (const n of nodes) {
      if (!n.parent) continue; const v = of(n), p = n.parent, x = n.x, y = n.y; n.x += v.vx; n.y += v.vy;
      const dx = n.x - p.x, dy = n.y - p.y, d = Math.hypot(dx, dy) || .1, L = reach(n), k = clamp(d, L * .94, L * 1.1) / d; n.x = p.x + dx * k; n.y = p.y + dy * k; // crowding turns a stem, but doesn't stretch it
      v.vx = n.x - x; v.vy = n.y - y; most = Math.max(most, Math.abs(v.vx) + Math.abs(v.vy));
    }
    return most > .004;
  }

  // Each stem is a spring at its joint, and carries everything above it. Thin ones give more.
  function bend(nodes, t, still) {
    breeze += clamp(t - then, 0, .05); then = t; // the breeze waits while you're away, so it never jumps
    for (const n of nodes) {
      const v = of(n), p = n.parent && of(n.parent), give = 1 / Math.sqrt(1 + v.size * .12);
      if (still) v.q = v.qv = 0;
      else { const wind = .03 * give * (.75 + .25 * Math.sin(breeze * .23)) * Math.sin(breeze * 1.05 - v.depth * .4 + v.seed * .12); v.q ??= wind; v.qv = (v.qv + (wind - v.q) * .014) * .94; v.q += v.qv; }
      v.acc = (p?.acc ?? 0) + (p ? v.q : 0); v.lean = Math.atan2(Math.sin(n.dir) * tall, Math.cos(n.dir)) + v.acc;
      if (!p) { v.sx = n.x; v.sy = n.y; continue; }
      const u = Math.max(0, (t - v.born) / 1.5), a = still || u >= 1 ? 1 : 1 - Math.exp(-6 * u) * Math.cos(9 * u) * (1 - u), x = n.x - n.parent.x, y = (n.y - n.parent.y) * tall, C = Math.cos(v.acc) * a, D = Math.sin(v.acc) * a; // springs out a little too far, then settles
      v.sx = p.sx + x * C - y * D; v.sy = p.sy + x * D + y * C;
      if (!still && t >= v.born && !v.landed) { v.landed = true; if (v.born > 0) for (let o = n, f = .007; o.parent && f > .0007; o = o.parent, f *= .75) of(o).qv += f * (Math.cos(n.dir) < 0 ? -1 : 1); }
    }
  }

  function halo(x, y, r, v, a) {
    const key = v.map(q => Math.round(q * 6)).join(); let s = halos[key];
    if (!s) { s = halos[key] = document.createElement('canvas'); s.width = s.height = 96; const k = s.getContext('2d'), g = k.createRadialGradient(48, 48, 0, 48, 48, 48); for (const [p, q] of [[0, 1], [.15, .6], [.35, .24], [.65, .06], [1, 0]]) g.addColorStop(p, ink(v, q)); k.fillStyle = g; k.fillRect(0, 0, 96, 96); }
    c.globalAlpha = clamp(a); c.drawImage(s, x - r, y - r, r * 2, r * 2); c.globalAlpha = 1;
  }
  const thick = v => 1.3 + Math.sqrt(v.size) * .62, knot = v => 4.6 + Math.sqrt(v.size) * .75, radius = () => clamp(15 / (fit.s * zoom.z), big, Math.max(40, big));
  function resize(w = canvas.clientWidth, h = canvas.clientHeight, x = Math.min(devicePixelRatio || 1, 2)) { dpr = x; box = { w, h }; canvas.width = box.w * dpr; canvas.height = box.h * dpr; fresh = true; }
  function hold() { zoom.z = clamp(zoom.z, 1, 6); zoom.x = clamp(zoom.x, box.w * (1 - zoom.z), 0); zoom.y = clamp(zoom.y, box.h * (1 - zoom.z), 0); }

  function draw(t, { can = null, chosen = null, low = 110, head = 96, bare = false, near = null, sprouts = false, bloomAll = false, ghost = null }) {
    const nodes = getNodes(), floor = box.h - low, still = calm.matches;
    if (moving) { moving = settle(); if (moving) moving = settle(); }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const g = c.createLinearGradient(0, 0, 0, box.h); g.addColorStop(0, '#070a18'); g.addColorStop(.6, '#101a38'); g.addColorStop(1, '#080b1a'); if (bare) c.clearRect(0, 0, box.w, box.h); else { c.fillStyle = g; c.fillRect(0, 0, box.w, box.h); }
    const k = fresh || still ? 1 : .07; if (!size) measure(); big = lerp(big, size, k);
    let R; for (let again = fresh ? 12 : 1; again--;) { // flower size and zoom depend on each other, so they settle before the first frame
    let l = -70, r = 70, top = -40, bottom = 0; R = radius();
    for (const n of nodes) { l = Math.min(l, n.x - R - 14); r = Math.max(r, n.x + R + 14); top = Math.min(top, n.y); bottom = Math.max(bottom, n.y); }
    if (ghost) { const x = ghost.n.x + Math.cos(ghost.dir) * (size + 20), y = ghost.n.y + Math.sin(ghost.dir) * (size + 20); l = Math.min(l, x - R * .7 - 8); r = Math.max(r, x + R * .7 + 8); top = Math.min(top, y); }
    root = lerp(root, Math.max(nodes.length === 1 ? 90 : 34, 46 / fit.s), k);
    // Wide trees are drawn a little taller, to use a tall screen.
    const wide = Math.min((box.w - 16) / (r - l), BIG), lift = clamp(((floor - head) / wide - R - 10 - root) / (bottom - top), 1, 1.5), s = Math.min(wide, (floor - head) / ((bottom - top) * lift + R + 10 + root)); tall = lerp(tall, nodes.length === 1 ? 1 : lift, k); bottom *= tall;
    fit.s = lerp(fit.s, s, k); fit.x = lerp(fit.x, -(l + r) / 2, k); fit.y = lerp(fit.y, floor - (bottom + root) * s, k); }
    fresh = false;
    bend(nodes, t, still);
    // Up close, the view flies to one flower. Everything else fades back.
    const base = { S: fit.s * zoom.z, x: (box.w / 2 + fit.x * fit.s) * zoom.z + zoom.x, y: fit.y * zoom.z + zoom.y };
    if (near) { if (!who || close < .02) cam = { x: of(near).sx, y: of(near).sy }; who = near; } else if (who && (close < .004 || !nodes.includes(who))) { who = null; close = 0; }
    close = still ? (near ? 1 : 0) : lerp(close, near ? 1 : 0, .085); const e = close * close * (3 - 2 * close); eye = lerp(eye, sprouts ? .56 : .43, still || close < .02 ? 1 : .1);
    if (who && e) {
      cam.x = lerp(cam.x, of(who).sx, still ? 1 : .14); cam.y = lerp(cam.y, of(who).sy, still ? 1 : .14);
      const S = Math.exp(lerp(Math.log(base.S), Math.log(Math.min(box.w * .41, box.h * lerp(.24, .17, clamp((eye - .43) / .13))) / CLOSE), e)), x = lerp(cam.x * base.S + base.x, box.w / 2, e), y = lerp(cam.y * base.S + base.y, box.h * eye, e);
      view = { S, x: x - cam.x * S, y: y - cam.y * S };
      // What it grew from sits below, and what grew from it fans out above.
      const put = (n, a) => { const v = of(n), q = of(who); v.sx = lerp(v.sx, q.sx + Math.cos(a) * STEP, e); v.sy = lerp(v.sy, q.sy + Math.sin(a) * STEP, e); v.lean = lerp(v.lean, a > 0 ? UP : a, e); }, m = who.kids.length;
      if (who.parent) put(who.parent, -UP); [...who.kids].sort((a, b) => a.x - b.x).forEach((n, i) => put(n, UP + (i - (m - 1) / 2) * Math.min(.62, 1.7 / m)));
    } else view = base;
    const S = view.S, first = of(nodes[0]), soil = (first.sy + root) * S + view.y, far = 1 - e;
    if (!bare) {
      if (e) { const v = of(who).colors[0], G = c.createRadialGradient(box.w / 2, box.h * eye, 0, box.w / 2, box.h * eye, box.h * .75); G.addColorStop(0, ink(v.map(q => q * .42), e)); G.addColorStop(1, ink(v.map(q => q * .13), e)); c.fillStyle = G; c.fillRect(0, 0, box.w, box.h); }
      if (far > .01 && soil < box.h + 60) { // the ground
        const G = c.createLinearGradient(0, soil, 0, soil + 130), x = first.sx * S + view.x; G.addColorStop(0, '#22335f'); G.addColorStop(1, '#0b1126'); c.globalAlpha = far; c.fillStyle = G; c.beginPath(); c.ellipse(x, soil + 200, Math.max(box.w * 1.15, 420), 200, 0, 0, TAU); c.fill(); c.strokeStyle = '#6f82bd66'; c.lineWidth = 1.2; c.stroke(); c.globalAlpha = 1;
      }
    }
    c.setTransform(dpr * S, 0, 0, dpr * S, dpr * view.x, dpr * view.y); c.lineCap = 'round';
    c.beginPath(); c.moveTo(first.sx, first.sy); c.quadraticCurveTo(first.sx - 3, first.sy + root * .5, first.sx, first.sy + root + e * 90); c.strokeStyle = ink(first.colors[0], .9); c.lineWidth = thick(first); c.stroke();
    for (const n of nodes) {
      if (!n.parent) continue; const v = of(n), p = of(n.parent), w = thick(v), L = Math.hypot(v.sx - p.sx, v.sy - p.sy) * .42, paint = c.createLinearGradient(p.sx, p.sy, v.sx, v.sy + .01);
      c.beginPath(); c.moveTo(p.sx, p.sy); c.bezierCurveTo(p.sx + Math.cos(p.lean) * L, p.sy + Math.sin(p.lean) * L, v.sx - Math.cos(v.lean) * L, v.sy - Math.sin(v.lean) * L, v.sx, v.sy); paint.addColorStop(0, ink(p.colors[0], .85)); paint.addColorStop(1, ink(v.colors[0], 1)); c.globalAlpha = n === who || n.parent === who ? 1 : lerp(1, .1, e);
      for (const extra of [9, 5]) { c.strokeStyle = ink(v.colors[1], .04); c.lineWidth = w + extra; c.stroke(); } c.strokeStyle = paint; c.lineWidth = w; c.stroke();
    }
    c.globalAlpha = 1;
    if (ghost) { // where a graft would grow
      const v = of(ghost.n), p = still ? 0 : Math.sin(t * 2.6), x = v.sx + Math.cos(ghost.dir) * (size + 20), y = v.sy + Math.sin(ghost.dir) * (size + 20) * tall, r = R * (.62 + .04 * p), a = Math.atan2(y - v.sy, x - v.sx);
      c.save(); c.strokeStyle = '#ffd9a0'; c.fillStyle = '#ffd9a01f'; c.lineWidth = 2.2; c.setLineDash([5, 6]); c.lineDashOffset = still ? 0 : -t * 9; c.beginPath(); c.moveTo(v.sx, v.sy); c.lineTo(x - Math.cos(a) * r, y - Math.sin(a) * r); c.stroke(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.stroke(); c.restore();
    }
    const flowers = [];
    for (const n of nodes) { // closed: a cut across the stem, in the flower's own colors
      const v = of(n), goal = n.kids.length && !bloomAll && n !== near && !(near && beside(n, near)) ? 0 : 1; v.r = lerp(v.r ?? 1, n.kids.length && bloomAll ? 0 : 1, still || !v.bloom ? 1 : .1); v.bloom = still ? goal : t < v.born ? 0 : Math.abs(goal - v.bloom) < .01 ? goal : lerp(v.bloom, goal, .06);
      const on = !can || can.includes(n), dim = on ? 1 : .3, hush = n === who || beside(n, who) ? 1 : lerp(1, .12, e);
      if (can && on && !bloomAll) halo(v.sx, v.sy, (n.kids.length ? 0 : R) + (chosen === n ? 44 : 28 + (still ? 0 : 4 * Math.sin(t * 3))), chosen === n ? PALE : v.colors[1], chosen === n ? .85 : .5);
      const w = knot(v) * (chosen === n ? 1.35 : 1);
      if (v.bloom < .98) { c.save(); c.globalAlpha = dim * hush * (1 - v.bloom); c.translate(v.sx, v.sy); c.rotate(v.lean + Math.PI / 2);
      v.colors.forEach((color, i) => { c.beginPath(); c.ellipse(0, 0, w * [.84, .56, .26][i], w * [.42, .27, .12][i], 0, 0, TAU); c.fillStyle = ink(color, 1); c.fill(); });
      c.beginPath(); c.ellipse(0, 0, w * .84, w * .42, 0, 0, TAU); c.strokeStyle = ink(PALE, .55); c.lineWidth = .8; c.stroke(); c.restore(); }
      if (v.bloom > .02 || (bloomAll && v.bloom)) flowers.push([n, v, dim]);
    }
    // Open flowers. Only a few are redrawn each frame, so a big tree stays smooth.
    const wide1 = (r, S, most) => Math.min(most, Math.ceil(r * 2.24 * S * dpr / 48) * 48), rest = wide1(R, base.S, flowers.length < 7 ? 576 : 320), small = wide1(BUD, base.S, 192); let fill = 10; flowers.sort((a, b) => (a[0] === who) - (b[0] === who)); turn = (turn + 4) % Math.max(4, flowers.length);
    flowers.forEach(([n, v, dim], i) => {
      const me = n === who, by = beside(n, who), Q = me ? lerp(R, CLOSE, e) : by ? lerp(R, KIN, e) : lerp(BUD, R, v.r), x = v.sx, y = v.sy, r = Q * 1.12, X = x * S + view.x, Y = y * S + view.y, px = me ? wide1(Q, S, 864) : v.r < .5 ? small : rest, seen = me || by ? 1 : 1 - .95 * e;
      if (X < -r * S || X > box.w + r * S || Y < -r * S || Y > box.h + r * S) return;
      v.face ??= document.createElement('canvas');
      const bud = v.r < .5 && !me; if (bud && v.face.width !== px && !fill--) { fill = 0; return; } // many can open at once, so they take turns
      if (v.face.width !== px || (!still && (me || (i - turn + flowers.length) % flowers.length < 4 || (v.bloom < 1 && !bud)))) { if (v.face.width !== px) v.face.width = v.face.height = px; drawFlower(v.face, v.now, still ? 3 : t, still || bud ? 1 : .15 + .85 * v.bloom); }
      c.globalAlpha = dim * seen * clamp(v.bloom * 3); c.drawImage(v.face, x - r, y - r, r * 2, r * 2); c.globalAlpha = 1;
      if (chosen === n) { c.strokeStyle = ink(PALE, .8); c.lineWidth = 1.2; c.beginPath(); c.arc(x, y, Q + 3, 0, TAU); c.stroke(); }
    });
  }
  const beside = (n, o) => !!o && (n.parent === o || o.parent === n);
  const at = n => ({ x: of(n).sx * view.S + view.x, y: of(n).sy * view.S + view.y });
  return {
    direction, draw, resize, at,
    // New nodes grow in one after another.
    grew(list, t) { measure(); list.forEach((n, i) => { of(n).born = t + .25 + i * Math.min(.35, 3 / list.length); of(n).bloom = 0; }); for (let i = 0; i < 60; i++) settle(); moving = true; zoom = { z: 1, x: 0, y: 0 }; },
    reload(ms = 250) { measure(); const stop = performance.now() + ms; while (performance.now() < stop && settle()); for (const n of getNodes()) { const v = of(n); v.vx = v.vy = 0; v.bloom = n.kids.length ? 0 : 1; } moving = false; fresh = true; who = null; close = 0; zoom = { z: 1, x: 0, y: 0 }; },
    near(x, y, among) { let best = null, d = 1; for (const n of among) { if (close > .5 && n !== who && !beside(n, who)) continue; const p = at(n), v = Math.hypot(p.x - x, p.y - y) / (n === who && close > .5 ? CLOSE * view.S : close > .5 ? 48 : n.kids.length ? 40 : Math.max(40, radius() * view.S)); if (v < d) { d = v; best = n; } } return best; },
    zoomBy(f, x, y) { const z = clamp(zoom.z * f, 1, 6), q = z / zoom.z; zoom = { z, x: x - (x - zoom.x) * q, y: y - (y - zoom.y) * q }; hold(); return z; },
    // Dragging a finger across the branches pushes them.
    brush(x, y, dx) { for (const n of getNodes()) { const p = at(n), d = Math.hypot(p.x - x, p.y - y); if (n.parent && d < 70) of(n).qv += Math.max(-24, Math.min(24, dx)) * .0009 * (1 - d / 70); } },
    pan(dx, dy) { zoom.x += dx; zoom.y += dy; hold(); },
  };
}
