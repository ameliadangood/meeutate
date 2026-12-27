// Draws the tree, one flower's family, and two flowers making another.
// On the tree, the newest flower is the biggest. Older ones shrink and fade by a steady percentage, and leave.
import { palette, express } from './genes.js';
import { draw as drawFlower } from './flower.js';
const TAU = Math.PI * 2, LINE = 7, BEADS = 4, TOP = 60; // how many generations a family shows, and how many solo steps in a row
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const ink = (v, a) => `rgba(${v.map(x => Math.round(x * 255))},${clamp(a)})`, calm = matchMedia('(prefers-reduced-motion:reduce)');
const looks = new WeakMap(), look = f => { let v = looks.get(f); if (!v) { const now = express(f.g, f.v); looks.set(f, v = { now, colors: palette(now) }); } return v; };

// Flowers grown alone are beads between the ones made with friends, except the one you're looking at and the parents of a pair.
// A long stretch alone shows only its latest few.
export function lineage(n, most = LINE) {
  const all = []; let pairs = 0, beads = 0, gap = false, kid = null;
  for (let o = n; o; kid = o, o = o.parent) {
    const bead = !!kid && !kid.mate && !o.mate && !!o.parent;
    if (kid?.mate && ++pairs >= most) break;
    if (!bead) beads = 0; else if (++beads > BEADS) { gap = true; continue; }
    all.push({ n: o, bead, pairs, gap }); gap = false;
  }
  return all;
}

// Where flowers sit on the tree, newest first, as fractions of its width. Each keeps this much of the size and brightness
// of the one above, and sits as high as it can without touching the others, on alternating sides.
const SIZE = .84, FADE = .87, PLACES = [];
for (let i = 0; i < 24; i++) {
  const r = .29 * SIZE ** i, x = i ? Math.min(.485 - r, .1 + r * 1.3) : 0; let y = i ? PLACES[i - 1].y + r * .5 : r;
  PLACES.forEach((o, n) => { const dx = !n ? x : (i - n) % 2 ? x + o.x : Math.abs(x - o.x), far = (r + o.r) * .97; if (dx < far) y = Math.max(y, o.y + Math.sqrt(far * far - dx * dx)); });
  PLACES.push({ x, y, r, a: Math.min(1, 1.1 * FADE ** i) });
}

export function makeView(canvas, getNodes) {
  const c = canvas.getContext('2d'); let W = 1, H = 1, dpr = 1, spots = new Map(), family = new Map(), goals = new Map(), open = 0, focus = null, guest = null, pairing = null, turn = 0, snap = true, tip = null;
  const unit = head => Math.min(W, (H - head + TOP) * .62);
  function place(n, age, head) {
    const u = unit(head), p = PLACES[age]; return { x: W / 2 + (n.s % 2 ? 1 : -1) * p.x * u, y: head + p.y * u, r: p.r * u, a: p.a };
  }
  // The stem is rooted below the screen. A slow lean moves the top most, and a smaller wave travels up it.
  function sway(y, t) { if (calm.matches) return 0; const up = clamp((H + 40 - y) / H), u = unit(TOP); return u * (up * up * .026 * Math.sin(t * .55) + up * .011 * Math.sin(t * 1.15 + y / u * 4.5)); }
  function moveTree(list, head, t) {
    const k = snap || calm.matches ? 1 : .055, now = new Set(list);
    list.forEach((n, age) => { const p = place(n, age, head); let q = spots.get(n); if (!q) spots.set(n, q = { ...p, r: snap ? p.r : 0 }); for (const z of ['x', 'y', 'r', 'a']) q[z] = lerp(q[z], p[z], k);
      const bob = calm.matches || !age ? 0 : Math.sin(t * .9 + n.s * 1.7) * q.r * .045; q.at = { x: q.x + sway(q.y, t) + bob, y: q.y + bob * .6, r: q.r, a: q.a }; }); // where the sway has carried it
    for (const n of spots.keys()) if (!now.has(n)) spots.delete(n);
    snap = false;
  }
  // A family: each flower sits above its two parents, side by side. Your line sways from one side to the other as pairs join.
  function pedigree(low) {
    const u = unit(TOP), R = u * (guest ? .2 : .25), y0 = TOP + R, under = guest ? 24 : 0, room = H - low - (y0 + R) - under, size = q => .88 ** Math.max(0, q.pairs - 1) * (q.bead ? .42 : 1), at = new Map();
    let all, s; for (let most = LINE; most > 2; most--) { all = lineage(focus, most); s = Math.min(u * .27, room / all.slice(1).reduce((sum, q) => sum + size(q), .2)); if (s > u * .17) break; } // fewer generations when there are many beads
    if (guest) at.set(guest, { x: W / 2 + u * .235, y: y0, r: R, a: 1, side: 0 }); // side by side, while you decide if they belong together
    let y = y0 + R + under + s * .2, x = guest ? W / 2 - u * .235 : W / 2, side = !guest && focus.s % 2 ? 1 : -1, first = true; // your family stays under your flower
    all.forEach((q, k) => {
      if (!k) return at.set(q.n, { x, y: y0, r: R, a: 1 });
      const big = s * size(q), kid = all[k - 1].n, a = 1 - Math.max(0, q.pairs - 1) * .11, r = Math.min(big * .43, u * .12), row = y + big / 2;
      if (kid.mate) { const from = x, mid = first && from === W / 2; x = W / 2 - side * u * (mid ? .13 : first && guest ? .02 : .075); at.set(kid.mate, { x: W / 2 + side * u * (mid ? .13 : first && guest ? .25 : clamp(Math.abs(2 * from - x - W / 2) / u, .2, .25)), y: row, r, a, side }); side = -side; first = false; }
      at.set(q.n, { x, y: row, r, a, gap: q.gap }); y += big;
    });
    return at;
  }
  function moveFamily(list, low) {
    const still = calm.matches; open = still ? +!!focus : lerp(open, focus ? 1 : 0, .09);
    goals = focus ? pedigree(low) : new Map(); const k = still ? 1 : .1;
    for (const [n, p] of goals) if (!family.has(n)) { const q = spots.get(n); family.set(n, q?.at && open < .5 ? { ...q.at } : { ...p, r: p.r * .3, a: 0 }); }
    for (const [n, q] of family) {
      const home = focus ? null : spots.get(n)?.at, p = goals.get(n) ?? home ?? { ...q, a: 0 };
      for (const z of ['x', 'y', 'r', 'a']) q[z] = lerp(q[z], p[z], k); q.side = p.side ?? q.side; q.gap = p.gap;
      if (!goals.has(n) && (home ? open < .01 : q.a < .01)) family.delete(n);
    }
  }
  const faces = new WeakMap();
  function bloom(f, { x, y, r }, a, t, redraw) {
    if (r < 1 || a < .01 || y - r > H) return;
    let face = faces.get(f); if (!face) faces.set(f, face = document.createElement('canvas'));
    const px = Math.min(1080, Math.ceil(r * 2.24 * dpr / 64) * 64);
    if (face.width !== px || (redraw && !calm.matches)) { if (face.width !== px) face.width = face.height = px; drawFlower(face, look(f).now, calm.matches ? 3 : t); }
    c.globalAlpha = a; c.drawImage(face, x - r * 1.12, y - r * 1.12, r * 2.24, r * 2.24); c.globalAlpha = 1;
  }
  function branch(n, older, dim, t) { // on the tree, every flower branches off one trunk
    const q = spots.get(n), p = older && spots.get(older), [one, two] = look(n).colors, y = q.y + q.r * 1.5, low = p ? p.y + p.r * 1.5 : H + 40, x = W / 2 + sway(y, t), to = q.at, trunk = c.createLinearGradient(0, y, 0, low + .01), g = c.createLinearGradient(x, y, to.x, to.y + .01);
    trunk.addColorStop(0, ink(one, q.a)); trunk.addColorStop(1, p ? ink(look(older).colors[0], p.a) : ink(one, q.a * .5)); c.lineCap = 'round'; c.lineWidth = clamp(q.r * .06, 1, 5); c.globalAlpha = dim; c.strokeStyle = trunk; c.beginPath(); c.moveTo(x, y); for (let v = y + 8; v < low; v += 8) c.lineTo(W / 2 + sway(v, t), v); c.lineTo(W / 2 + sway(low, t), low); c.stroke();
    g.addColorStop(0, ink(one, 1)); g.addColorStop(1, ink(two, 1)); c.globalAlpha = q.a * dim; c.strokeStyle = g; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x, to.y + q.r * .4, to.x, to.y); c.stroke(); c.globalAlpha = 1;
  }
  function drawFamily(t, dim, alone) {
    const items = [...family], line = [...goals.keys()].filter(n => 's' in n).sort((a, b) => b.s - a.s); c.lineCap = 'round';
    line.forEach((n, k) => {
      const kid = family.get(n), old = line[k + 1]; if (!old) return;
      for (const f of n.mate ? [old, n.mate] : [old]) { // both parents rise the same way to the flower they made
        const q = family.get(f); if (!q) continue; const g = c.createLinearGradient(q.x, q.y, kid.x, kid.y + .01); g.addColorStop(0, ink(look(f).colors[0], 1)); g.addColorStop(1, ink(look(n).colors[0], 1));
        c.strokeStyle = g; c.lineWidth = clamp(q.r * .1, 1.5, 4); c.globalAlpha = Math.min(q.a, open) * dim; if (q.gap) c.setLineDash([1, 6]);
        c.beginPath(); c.moveTo(q.x, q.y); c.quadraticCurveTo(q.x, lerp(q.y, kid.y + kid.r * .3, .75), kid.x, kid.y + kid.r * .2); c.stroke(); c.setLineDash([]);
      }
    });
    c.globalAlpha = 1; turn = (turn + 3) % Math.max(1, items.length);
    items.forEach(([n, q], i) => {
      bloom(n, q, q.a * (alone && n === focus ? 1 : dim), t, n === focus || (i - turn + items.length) % items.length < 3);
      if (!('s' in n) && focus) { // whose it was
        const name = n.name || 'A friend', under = !q.side, space = under ? q.r * 2 : (q.side > 0 ? W - q.x : q.x) - q.r - 12; c.globalAlpha = Math.max(.75, q.a) * open * dim * clamp(q.a * 3); c.fillStyle = '#e8ecf6'; c.textBaseline = 'middle'; c.textAlign = under ? 'center' : q.side > 0 ? 'left' : 'right'; c.font = '14px system-ui,sans-serif';
        const wide = c.measureText(name).width; if (wide > space) c.font = `${Math.max(11, 14 * space / wide)}px system-ui,sans-serif`; c.fillText(name, under ? q.x : q.x + q.side * (q.r + 7), under ? q.y + q.r + 12 : q.y, space); c.globalAlpha = 1;
      }
    });
  }
  // The two parents drift together, and what they made opens where they met.
  function drawPair(t) {
    const { p, a, b, kid, from, other } = pairing, u = unit(TOP), y = H * .43, come = ease(p / .28), join = ease((p - .42) / .3), r = u * .2, gone = 1 - ease((p - .55) / .2), gap = u * .25 * (1 - join);
    bloom(a, { x: lerp(from.x, W / 2 - gap, come), y: lerp(from.y, y, come), r: lerp(from.r, r, come) }, gone, t, true); bloom(b, { x: lerp(other.x, W / 2 + gap, come), y: lerp(other.y, y, come), r: lerp(other.r, r, come) }, gone, t, true);
    const spot = { x: W / 2, y, r: u * .29 * ease((p - .56) / .3), a: 1 }; bloom(kid, spot, 1, t, true);
    if (p >= 1) { const { done } = pairing; pairing = null; spots.set(kid, spot); done(); }
  }
  // Every flower on the tree you could tap, and every one of yours in a family.
  const shown = () => (focus ? [...family].filter(([n]) => goals.has(n) && 's' in n) : [...spots].filter(([, q]) => q.a > .03 && q.y - q.r < H).map(([n, q]) => [n, q.at ?? q]));
  return {
    resize(w = canvas.clientWidth, h = canvas.clientHeight, x = Math.min(devicePixelRatio || 1, 2)) { W = w; H = h; dpr = x; canvas.width = W * dpr; canvas.height = H * dpr; snap = true; },
    // After the saved tree is read again, everything is a new object.
    reset() { spots.clear(); family.clear(); goals.clear(); open = 0; focus = guest = pairing = null; snap = true; },
    // With a friend's flower in hand, it's shown beside yours.
    look(n, friend = null) { focus = n; guest = friend; }, tip(n) { tip = n; },
    enter(n, spot) { spots.set(n, { ...spot, a: 1 }); family.clear(); goals.clear(); open = 0; },
    pair(a, b, kid, done) { const from = family.get(a) ?? spots.get(a) ?? { x: W / 2, y: H, r: 0 }, other = family.get(guest) ?? { x: W * 1.4, y: H * .43, r: unit(TOP) * .2 }; pairing = { a, b, kid, done, from: { ...from }, other: { ...other }, t: null, p: 0 }; focus = guest = null; family.clear(); goals.clear(); open = 0; },
    get busy() { return !!pairing; },
    onTree(n) { const age = getNodes().indexOf(n); if (age < 0) return false; const p = place(n, age, TOP); return p.a > .03 && p.y - p.r < H; },
    at(n) { const q = focus ? family.get(n) : spots.get(n)?.at; return q && { x: q.x, y: q.y, r: q.r }; },
    near(x, y) { let best = null, d = 1.15; for (const [n, q] of shown()) { const v = Math.hypot(q.x - x, q.y - y) / Math.max(q.r, 24); if (v < d) { d = v; best = n; } } return best; },
    // `head` and `low` are what the page covers at the top and bottom. `alone` hides the family while you choose what grows.
    draw(t, { head = TOP, low = 96, alone = false, ring = false } = {}) {
      const list = getNodes().filter(n => n !== pairing?.kid), still = calm.matches;
      c.setTransform(dpr, 0, 0, dpr, 0, 0); const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#070a18'); g.addColorStop(.6, '#101a38'); g.addColorStop(1, '#080b1a'); c.fillStyle = g; c.fillRect(0, 0, W, H);
      moveTree(list, head, t); moveFamily(list, low); if (pairing) pairing.p = (t - (pairing.t ??= t)) / (still ? .8 : 3.4);
      const dim = pairing ? lerp(1, .12, ease(pairing.p * 5)) : 1, back = dim * (1 - ease(open * 1.6));
      if (back > .01) {
        for (let i = list.length; i--;) branch(list[i], list[i + 1], back, t);
        if (!family.size) turn = (turn + 3) % list.length;
        for (let i = list.length; i--;) {
          const n = list[i], q = spots.get(n).at; if (family.has(n) || pairing?.a === n) continue;
          if (ring || tip === n) { c.globalAlpha = (tip === n ? 1 : .55 * q.a) * back; c.strokeStyle = '#ffd9a0'; c.lineWidth = tip === n ? 2.5 : 1.5; c.beginPath(); c.arc(q.x, q.y, q.r + 3 + (still ? 0 : Math.sin(t * 3) * 1.5), 0, TAU); c.stroke(); }
          bloom(n, q, q.a * back, t, !family.size && (!i || (i - turn + list.length) % list.length < 3));
        }
      }
      drawFamily(t, dim * (alone ? .06 : 1), alone); if (pairing) drawPair(t);
    },
  };
}
