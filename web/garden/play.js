// The puzzle's screen: the target, the small tree two friends share, and your own flowers to bring to it.
import { palette, express, encode } from './genes.js';
import { draw } from './flower.js';
import { match } from './rules.js';
import { FULL, at, complete, first, graft, keep, kept, mate, myTurn, pool, prune, put } from './puzzle.js';
const $ = id => document.getElementById(id), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), R = 30, KNOT = 4, UP = -Math.PI / 2, calm = matchMedia('(prefers-reduced-motion:reduce)');
const looks = new WeakMap(), look = f => { let l = looks.get(f); if (!l) looks.set(f, l = { now: express(f.g, f.v) }); return l; }, css = (f, k = 0) => `rgb(${palette(look(f).now)[k].map(v => Math.round(v * 255))})`;
const friend = p => p.them.name || 'your friend', Friend = p => p.them.name || 'Your friend';

// `garden` returns the garden in play. `send` shares this turn's link, `leave` goes back to the tree, and `stale` says if another tab has moved on.
export function makePlay({ garden, send, leave, stale, testing }) {
  let p = null, picked = null, grafting = false, hints = false, turn = 0; const faces = new Set;

  // ---- Flowers on the page. They all sway together, so two that match look it.
  const face = f => { const c = document.createElement('canvas'); c.f = f; faces.add(c); return c; };
  function paint(c, t) { const px = Math.min(480, Math.round(c.clientWidth * Math.min(devicePixelRatio || 1, 2))), { now } = look(c.f); if (!px) return; if (c.width !== px) c.width = c.height = px; draw(c, now, (calm.matches ? 3 : t) - now.seed * 40); c.done = true; }
  function frame(t) { for (const c of faces) if (!c.isConnected) faces.delete(c); const l = [...faces]; for (const c of l) if (!c.done) paint(c, t); if (!calm.matches) for (let i = 0; i < Math.min(5, l.length); i++) paint(l[turn = (turn + 1) % l.length], t); }

  // ---- The shared tree
  function layout() {
    const l = p.tree.map(n => ({ n, r: n.on ? R : KNOT, lean: (n.i * 7919 % 13) / 13, kids: [] })), by = new Map(l.map(o => [o.n.i, o])); for (const o of l) { o.up = by.get(o.n.up); o.up?.kids.push(o); }
    const set = (o, x, y, dir) => { Object.assign(o, { x, y, dir }); const m = o.kids.length; o.kids.forEach((k, i) => { const d = m === 1 ? dir + (k.lean < .5 ? -.6 : .6) : dir + (i - (m - 1) / 2) * Math.min(1.25, 2.9 / m), a = d + (UP - d) * .36, L = o.r + k.r + 14; set(k, x + Math.cos(a) * L, y + Math.sin(a) * L, a); }); };
    const roots = l.filter(o => !o.up); roots.forEach((o, i) => set(o, i * 80, 0, UP));
    for (let q = 0; q < 400; q++) {
      for (let i = 0; i < l.length; i++) for (let j = 0; j < i; j++) { const a = l[i], b = l[j], dx = a.x - b.x || .1, dy = a.y - b.y, d = Math.hypot(dx, dy) || .1, want = a.r + b.r + 9; if (d < want) { const f = (want - d) / d * .42; if (a.up) { a.x += dx * f; a.y += dy * f; } if (b.up) { b.x -= dx * f; b.y -= dy * f; } } }
      for (const o of l) if (o.up) { const u = o.up, dx = o.x - u.x, dy = o.y - u.y, d = Math.hypot(dx, dy) || .1, L = o.r + u.r + 14, f = (clamp(d, L * .9, L * 2.1) - d) / d * .5; o.x += dx * f; o.y = Math.min(o.y + dy * f, 8); }
    }
    return l;
  }
  function button(f, name, tap) {
    const b = document.createElement('button'); b.className = f === picked ? 'f on' : 'f'; b.append(face(f)); if (tap) b.onclick = tap; b.setAttribute('aria-label', name); b.setAttribute('aria-pressed', f === picked);
    if (hints) { const d = document.createElement('span'); d.className = 'dots'; for (const y of match(f, p.target)) { const i = document.createElement('i'); if (y) i.className = 'y'; d.append(i); } b.append(d); } return b;
  }
  const place = (b, x, y, r) => Object.assign(b.style, { left: x + 'px', top: y + 'px', width: r * 2 + 'px', height: r * 2 + 'px' });
  function drawStage() {
    const s = $('stage'); if (!p || s.hidden) return; const had = [...s.querySelectorAll('.f')].indexOf(document.activeElement), W = s.clientWidth, H = s.clientHeight; if (!H) return; s.replaceChildren();
    if (p.stage === 'keep') { const cols = W > H * 1.1 ? 3 : 2, rows = 6 / cols, r = Math.min(W / cols / 2 - 6, H / rows / 2 - 8, 80); p.kids.forEach((f, i) => { const b = button(f, `Offspring ${i + 1}`, () => choose(f)); place(b, W / 2 + (i % cols - (cols - 1) / 2) * (r * 2 + 14), H / 2 + (Math.floor(i / cols) - (rows - 1) / 2) * (r * 2 + 14), r); s.append(b); }); }
    else {
      const l = layout(), left = Math.min(...l.map(o => o.x)) - R, right = Math.max(...l.map(o => o.x)) + R, top = Math.min(...l.map(o => o.y)) - R, k = Math.min(W / (right - left), (H - 14) / (R + 14 - top), 1.7), X = o => W / 2 + (o.x - (left + right) / 2) * k, Y = o => H - 8 - (R + 6 - o.y) * k;
      const stem = o => { const u = o.up, x = X(o), y = Y(o), x0 = u ? X(u) : x - 6, y0 = u ? Y(u) : H, L = Math.hypot(x - x0, y - y0) * .42, d = u?.dir ?? UP, e = Math.atan2(y - y0, x - x0); return `<path d="M${x0} ${y0}C${x0 + Math.cos(d) * L} ${y0 + Math.sin(d) * L} ${x - Math.cos(e) * L} ${y - Math.sin(e) * L} ${x} ${y}" stroke="${css(o.n)}" stroke-width="${4 * Math.min(1.3, k)}" fill="none" stroke-linecap="round" opacity=".85"/>` + (o.n.on ? '' : `<circle cx="${x}" cy="${y}" r="4" fill="${css(o.n)}"/>`); };
      s.innerHTML = `<svg aria-hidden="true">${l.map(stem).join('')}</svg>`;
      for (const o of l) if (o.n.on) { const ahead = o.n.i === p.forward && p.stage !== 'prune' && p.stage !== 'forward', b = button(o.n, ahead ? 'The flower put forward' : 'A flower on the shared tree', () => choose(o.n)); place(b, X(o), Y(o), R * k); if (ahead) b.classList.add('from'); s.append(b); }
    }
    if (had >= 0) s.querySelectorAll('.f')[had]?.focus({ preventScroll: true });
  }

  // ---- Your own flowers, on branches like your tree. It scrolls, so they all keep the same size.
  function drawOwn() {
    const box = $('own'); if (!p || box.hidden) return; const l = garden().bag(p), W = box.clientWidth, H = box.clientHeight, u = Math.min(W, 420), r = .155, spots = [], top = box.of === p ? box.scrollTop : 0, had = [...box.querySelectorAll('.f')].indexOf(document.activeElement);
    l.forEach((f, i) => { const x = i ? .24 : 0; let y = i ? spots[i - 1].y + r * .5 : r; spots.forEach((o, n) => { const dx = !n ? x : (i - n) % 2 ? x + o.x : Math.abs(x - o.x), far = r * 1.94; if (dx < far) y = Math.max(y, o.y + Math.sqrt(far * far - dx * dx)); }); spots.push({ x, y }); });
    const tall = Math.max(H, (spots.at(-1).y + r * 2) * u + 24), list = l.map((f, i) => ({ f, i, x: W / 2 + (i % 2 ? 1 : -1) * spots[i].x * u, y: 4 + spots[i].y * u, r: r * u, used: p.used.includes(encode(f.g)) }));
    const low = i => (list[i + 1] ? list[i + 1].y + list[i + 1].r * 1.5 : tall), fade = (id, x1, y1, x2, y2, a, b) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2 + .01}"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
    box.innerHTML = `<svg aria-hidden="true" style="height:${tall}px"><defs>${list.map(o => fade('b' + o.i, W / 2, o.y + o.r * 1.5, o.x, o.y, css(o.f), css(o.f, 1)) + fade('t' + o.i, 0, o.y + o.r * 1.5, 0, low(o.i), css(o.f), css((list[o.i + 1] ?? o).f))).join('')}</defs>${list.map(o => { const y = o.y + o.r * 1.5, wide = clamp(o.r * .06, 1, 5); return `<path d="M${W / 2} ${y}L${W / 2 + .01} ${low(o.i)}" stroke="url(#t${o.i})" stroke-width="${wide}" stroke-linecap="round"/><path d="M${W / 2} ${y}Q${W / 2} ${o.y + o.r * .4} ${o.x + .01} ${o.y}" stroke="url(#b${o.i})" stroke-width="${wide}" fill="none" stroke-linecap="round"/>`; }).join('')}</svg>`;
    for (const o of list) { const b = button(o.f, `Flower ${o.i + 1} on your tree, from the newest`); b.disabled = o.used; place(b, o.x, o.y, o.r); if (o.used) b.classList.add('used'); box.append(b); }
    box.of = p; box.scrollTop = top; if (had >= 0) box.querySelectorAll('.f')[had]?.focus({ preventScroll: true });
    // A tap goes to the nearest flower that's left.
    box.onclick = e => { const b = box.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top + box.scrollTop, key = !e.detail && e.target.closest('.f'), o = key ? list[[...box.querySelectorAll('.f')].indexOf(key)] : list.filter(o => !o.used).map(o => [Math.hypot(o.x - x, o.y - y) - o.r, o]).sort((a, b) => a[0] - b[0]).filter(([d]) => d < 16)[0]?.[1]; if (o && !o.used) choose(o.f); };
  }

  // ---- The top row, the words and the buttons
  function big(id, f, name) { const b = $(id); if (b.f === f && b.name === name && b.of === p) return; Object.assign(b, { f, name, of: p }); b.replaceChildren(); if (f) b.append(face(f)); else { const e = document.createElement('div'); e.className = 'empty'; b.append(e); } const s = document.createElement('span'); s.textContent = name; b.append(s); b.disabled = !f; }
  const say = text => { $('puzzleSay').textContent = text; };
  function show(text) {
    const s = p.stage, own = s === 'first' || grafting, over = pool(p).length > FULL, mine = garden().bag(p).some(f => !p.used.includes(encode(f.g))), fresh = p.draft?.kind === 'graft', done = complete(p);
    big('target', p.target, 'The target'); const three = own || s === 'mate'; big('from', at(p, p.forward) ?? null, s === 'first' ? 'Sent to you' : 'Put forward'); $('from').hidden = !three; $('top').className = three ? 'three' : ''; big('look', picked, picked ? (s === 'mate' && !grafting ? 'Its mate' : 'This one') : three ? 'Tap a flower' : 'Tap one to compare');
    const pooled = done ? 'The gene pool is complete' : 'Something is still missing from the gene pool';
    say(text ?? (grafting ? `Choose a flower to graft. It’s your whole turn, and ${friend(p)} mates it next` : { first: 'Choose one of yours to mate with it', mate: `Choose a mate for the ringed flower. ${pooled}`, keep: 'Keep one', prune: 'The tree is full. Prune one', forward: `Put one forward for ${friend(p)} to mate`, send: p.draft?.won ? '' : fresh ? 'Grafted. Send it, so they can take their turn' : 'Your turn is done. Send it, so they can take theirs', sent: `Waiting for ${friend(p)}. ${pooled}`, won: '' }[s]));
    $('go').textContent = grafting ? 'Graft it' : { first: 'Mate these two', mate: 'Mate these two', keep: 'Keep it', prune: 'Prune it', forward: 'Put it forward', send: `Send it to ${friend(p)}`, sent: `Send it again` }[s] ?? ''; $('go').disabled = !picked && myTurn(p); $('go').className = s === 'sent' ? 'act' : 'act go';
    $('graft').hidden = !(grafting || (s === 'mate' && mine)); $('graft').textContent = grafting ? 'Back' : 'Graft instead'; $('close').hidden = false; $('close').textContent = myTurn(p) ? 'Later' : 'Your tree'; $('hints').hidden = !testing; $('hints').textContent = hints ? 'Test: hide hints' : 'Test: show hints';
    $('own').hidden = !own; $('stage').hidden = own; drawOwn(); drawStage(); if (over && s !== 'prune') throw new Error('the tree is over full');
  }

  // ---- Turns
  function choose(f) {
    if (p.stage === 'mate' && !grafting && f.i === p.forward) return say(p.turn && at(p, p.forward) ? `${Friend(p)} put this one forward. Choose its mate` : 'Choose its mate');
    if (p.stage === 'prune') { const why = kept(p, f); if (why) { picked = null; return show(why === 'new' ? 'You just added this one. Prune another' : 'The target needs this one. Prune another'); } }
    picked = f; show();
  }
  function step(change) { if (stale()) return; change(); picked = null; grafting = false; const node = garden().played(p); if (p.stage === 'won') won(node); else show(); }
  $('go').onclick = () => {
    if (!myTurn(p)) return pass(); const f = picked; if (!f) return;
    step(() => { if (grafting) return graft(p, f); if (p.stage === 'first') { if ('s' in f) p.root = f; return first(p, f); } if (p.stage === 'mate') return mate(p, f); if (p.stage === 'keep') return keep(p, p.kids.indexOf(f)); if (p.stage === 'prune') return prune(p, f); put(p, f); });
  };
  async function pass() { const q = p; if (stale()) return; if (await send(q) && p === q && q.stage === 'send') { q.stage = 'sent'; garden().save(); show(); } }
  $('graft').onclick = () => { grafting = !grafting; picked = null; show(); };
  $('hints').onclick = () => { hints = !hints; show(); };
  $('close').onclick = () => { hide(); leave(); };

  // ---- Bigger looks, and the end
  function over(title, text, flowers, actions) {
    const o = $('over'), d = document.createElement('div'), line = (t, c) => { const e = document.createElement('p'); e.textContent = t; e.className = c; return e; }; o.replaceChildren(); d.className = flowers.length > 1 ? 'two' : '';
    d.append(...flowers.map(([f, name]) => { const e = document.createElement('figure'), c = document.createElement('figcaption'); c.textContent = name; e.append(face(f), c); return e; })); if (title) o.append(line(title, 'title')); o.append(d); if (text) o.append(line(text, ''));
    o.append(...actions.map(([t, f], i) => { const b = document.createElement('button'); b.textContent = t; b.className = i ? 'small' : 'act go'; b.onclick = f; return b; })); o.hidden = false; $('board').inert = true; o.querySelector('button').focus({ preventScroll: true });
  }
  const shut = () => { $('over').hidden = true; $('board').inert = false; };
  $('target').onclick = $('from').onclick = $('look').onclick = () => over('', '', [[p.target, 'The target'], picked ? [picked, 'This one'] : at(p, p.forward) && [at(p, p.forward), p.stage === 'first' ? 'Sent to you' : 'Put forward']].filter(Boolean), [['Back', shut]]);
  // If it's yours, your friend still needs the link. If it's theirs, it has just arrived.
  function won(node) {
    const home = () => { hide(); leave(node); }, title = p.tries === 1 ? 'You grew it on the first try!' : `You grew it together in ${p.tries} tries`, two = [[node, 'Yours'], [p.target, 'The target']];
    if (!node.owed) return over(title, 'It’s on both of your trees now.', two, [['See your tree', home]]);
    over(title, `It’s on your tree. Send it to ${friend(p)}, so it joins theirs too.`, two, [[`Send it to ${friend(p)}`, async () => { if (await send(p)) { if (node.owed) garden().told(node); home(); } }], ['Your tree', home]]);
  }
  function hide() { p = null; picked = null; shut(); $('puzzle').hidden = true; }
  new ResizeObserver(drawStage).observe($('stage')); new ResizeObserver(drawOwn).observe($('own'));
  return {
    frame, hide, get open() { return !!p; },
    show(puzzle, { text, node } = {}) { shut(); p = puzzle; picked = null; grafting = false; $('puzzle').hidden = false; $('puzzle').focus({ preventScroll: true }); show(text); if (node) won(node); },
    back() { if (!$('over').hidden && p.stage !== 'won') shut(); else if (grafting) $('graft').click(); else if ($('over').hidden) $('close').click(); },
    // The puzzles you're in the middle of, with the ones waiting for you first.
    list(l, pick, close) {
      const box = $('list'); box.replaceChildren(...l.map(q => { const b = document.createElement('button'), s = document.createElement('span'); s.textContent = `With ${q.them.name || 'a friend'}`; const w = document.createElement('small'); w.textContent = myTurn(q) ? 'Your turn' : q.stage === 'send' ? 'Not sent yet' : 'Waiting for them'; s.append(w); b.append(face(q.target), s); b.onclick = () => pick(q); return b; }));
      const b = document.createElement('button'); b.className = 'act'; b.textContent = 'Back'; b.onclick = close; box.append(b);
    },
  };
}
