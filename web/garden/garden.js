// Everything happens on the tree. Tapping a flower moves in close, and tapping away moves back out.
import { stranger, express } from './genes.js';
import { draw } from './flower.js';
import { openGarden, readLink, writeLink, branchOf } from './state.js';
import { SIZES, memory, fill } from './sample.js';
import { flowerPicture, treePicture } from './picture.js';
import { makeTree } from './tree.js';
const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion:reduce)'), time = () => performance.now() / 1000;
let store = null; try { store = localStorage; } catch { /* blocked */ }
const size = Number(new URLSearchParams(location.search).get('test') ?? document.documentElement.dataset.test), testing = SIZES.includes(size); if (testing) store = memory();
const garden = openGarden(store), canvas = $('tree'), tree = makeTree(canvas, () => garden.nodes), sharp = Math.min(devicePixelRatio || 1, 2);
let focus = null, shown = null, cutting = null, pair = null, plots = [], minis = [], parcel = null, keys = false, soon = 0;

const say = text => { $('say').textContent = text; };
const guest = () => express(garden.pending.g, garden.pending.v);
function flower(g, size, label) { const el = document.createElement('canvas'); el.style.width = el.style.height = size; el.setAttribute('role', 'img'); el.setAttribute('aria-label', label); minis.push({ el, g }); return el; }

// ---- What's on screen
const PANELS = ['picture', 'orchard'], NAMES = ['Jo', 'Sam', 'Kit', '']; // for made-up strangers
function clear(panel) {
  clearTimeout(soon);
  minis = []; plots = []; shown = cutting = parcel = pair = null; say('');
  for (const p of PANELS) $(p).hidden = p !== panel;
  for (const id of ['sprouts', 'kin', 'back', 'regrow', 'gift', 'snip', 'share', 'again', 'toOrchard', 'arrive', 'sizes', 'drop', 'here', 'sheet']) $(id).hidden = true;
  canvas.inert = !!panel;
}
// The whole tree.
function home(text) {
  if (garden.pending) return choosing();
  clear(); $('sizes').hidden = !testing; $('share').hidden = false; $('share').textContent = 'Share tree'; $('again').hidden = $('arrive').hidden = testing; $('toOrchard').hidden = garden.trees.length < 2;
  say(text ?? (garden.full ? 'This tree is full. Press and hold a branch to cut it off.' : garden.ready ? 'Ready for a cutting. Press and hold a branch.' : garden.nodes.length < 4 ? 'Tap a flower to look closer' : ''));
}
// With someone's flower in hand. Every ring opens, so you can compare them all. The one you tap is
// shown next to theirs, and a dashed branch shows where the graft would grow.
function choosing(n = focus && garden.nodes.includes(focus) ? focus : garden.leaves().reduce((a, b) => (b.at >= a.at ? b : a))) {
  clear(); const p = garden.pending; focus = n; pair = { n, dir: tree.direction(n, true) };
  $('gift').hidden = $('drop').hidden = $('here').hidden = false; $('here').disabled = garden.full;
  $('giftSay').textContent = garden.nodes.length > 1 ? 'Tap one of yours to graft onto' : 'This flower is for you. Graft it onto yours?';
  $('mine').replaceChildren(flower(express(n.g, n.v), 'min(30vw,17dvh,130px)', 'Your flower')); $('theirs').replaceChildren(flower(guest(), 'min(30vw,17dvh,130px)', 'Their flower')); $('theirName').textContent = p.from ? `From ${p.from}` : 'Theirs';
}
// Close up on one flower. If nothing has grown today, three possibilities sprout from it.
function open(n, text = '', anyway = false) {
  clear(); shown = focus = n; $('back').hidden = $('share').hidden = false; $('share').textContent = 'Share flower'; say(text);
  const can = !n.kids.length && !garden.full && !text;
  if (can && (garden.rested || anyway)) {
    $('sprouts').hidden = false; say('Pick one to keep');
    $('brood').replaceChildren(...garden.brood(n).map((g, i) => { const b = document.createElement('button'); b.append(flower(express(g, garden.vitality), 'min(30vw,18dvh,150px)', `Choice ${i + 1}`)); b.onclick = () => grow(n, i); return b; }));
  } else $('regrow').hidden = !can;
  const kin = n.theirs ? [n.theirs, n.tv, 'Grafted from', n.from ? `${n.from}’s flower` : 'someone’s flower'] : n.stock ? [n.stock.g, n.stock.v, 'Cut from', 'this flower'] : null;
  if (kin) { $('kin').hidden = false; $('kinPic').replaceChildren(flower(express(kin[0], kin[1]), '64px', '')); $('kinSay').textContent = `${kin[2]} ${kin[3]}`; }
}

// ---- Growing
function grow(n, i) { if (caughtUp()) return; const kid = garden.evolve(n, tree.direction(n, false), i); if (kid) tree.grew([kid], time()); home(kid ? '' : undefined); canvas.focus({ preventScroll: true }); }
$('regrow').onclick = () => { if (!caughtUp()) open(shown, '', true); };
$('here').onclick = () => {
  if (caughtUp() || !pair) return; const { sent } = garden.pending, kid = garden.branch(pair.n, pair.dir); if (!kid) return home();
  tree.grew([kid], time()); open(kid, sent ? 'Share it to show them what it became' : 'Grafted');
  // The new flower gets a moment to itself, then today's three options sprout, unless you're busy sharing it.
  const next = () => { if (shown !== kid || !garden.rested) return; if ($('sheet').hidden && !$('share').disabled) open(kid); else soon = setTimeout(next, 1000); };
  soon = setTimeout(next, 4000);
};
$('back').onclick = () => { home(); canvas.focus({ preventScroll: true }); };
$('drop').onclick = () => { garden.leave(); home(); };
function choose(n) { if (cutting) consider(n); else if (garden.pending) choosing(n); else open(n); }

// ---- Cutting: hold a branch and it lights up. Nothing happens until you say so
function consider(n) {
  if (!n.parent) { home("A tree's first flower can't be cut"); return; }
  clear(); cutting = branchOf(n); $('snip').hidden = false; const days = garden.wait;
  $('snipSay').textContent = days ? `You can take your next cutting in ${days} ${days === 1 ? 'day' : 'days'}` : 'Plant this branch as its own tree?';
  $('cut').textContent = days ? 'Test: cut anyway' : 'Cut and plant'; $('cut').className = days ? 'act' : 'act go';
}
$('keep').onclick = () => home();
$('cut').onclick = () => { const n = cutting[0]; if (caughtUp()) return; if (garden.cut(n, true)) settleIn('Your cutting has taken root', true); };
// Shows whichever tree is current. A new cutting grows in from the ground.
function settleIn(text, planted) { focus = null; tree.reload(); if (planted) tree.grew(garden.nodes.slice(1), time()); home(text); }

// ---- The orchard
function orchard() {
  if (caughtUp()) return; clear('orchard');
  $('plots').replaceChildren(...garden.trees.map((nodes, i) => { const b = document.createElement('button'), c = document.createElement('canvas'); b.setAttribute('aria-label', `Tree ${i + 1}, ${nodes.length} ${nodes.length === 1 ? 'flower' : 'flowers and rings'}`); if (i === garden.now) b.setAttribute('aria-current', 'true'); b.append(c); b.onclick = () => { if (caughtUp()) return; garden.visit(i); settleIn(); }; plots.push(makeTree(c, () => nodes)); return b; }));
  for (const p of plots) { p.resize(); p.reload(30); } plots.forEach(p => p.draw(time(), PLOT)); $('orchard').focus({ preventScroll: true });
}
const PLOT = { low: 18, head: 14, bare: true };
$('toOrchard').onclick = orchard; $('leave').onclick = () => home();

// ---- Sharing. A tree is just a picture. A flower can go as a picture or just a link, and either lets someone graft it
const here = () => location.origin + location.pathname, linkTo = n => (n ? `${here()}#${writeLink(garden.card(n), garden.name)}` : here());
$('share').onclick = () => {
  if (caughtUp()) return; if (!shown) return sendPicture(null);
  $('sheet').hidden = false; $('nick').value = garden.name; $('asLink').textContent = 'Just the link'; $('asPicture').focus({ preventScroll: true });
};
const closeSheet = () => { garden.name = $('nick').value; $('sheet').hidden = true; };
$('sheet').onclick = e => { if (e.target === $('sheet')) closeSheet(); };
$('nick').onkeydown = e => { if (e.key === 'Enter') $('nick').blur(); };
async function sendPicture(n) {
  const link = linkTo(n), text = `${n ? 'Graft this flower onto your tree' : 'My tree so far'}: ${link}`;
  $('share').disabled = true; let blob = null; try { blob = await (n ? flowerPicture(n) : treePicture(garden.nodes)); } catch { /* the link still works */ } $('share').disabled = false;
  if (!navigator.share) return preview(n, link, blob);
  const files = blob && [new File([blob], n ? 'flower.jpg' : 'tree.jpg', { type: blob.type })], all = files && { files, text };
  try { await navigator.share(all && navigator.canShare?.(all) ? all : { text }); } catch (e) { if (e.name !== 'AbortError') preview(n, link, blob); }
}
$('asPicture').onclick = () => { closeSheet(); sendPicture(shown); };
$('asLink').onclick = async () => {
  garden.name = $('nick').value; const link = linkTo(shown); if (!navigator.share) return copy($('asLink'), link);
  try { await navigator.share({ url: link }); $('sheet').hidden = true; } catch (e) { if (e.name !== 'AbortError') copy($('asLink'), link); }
};
// For browsers without a share menu.
function preview(n, link, blob) {
  clear('picture'); parcel = { n, link }; const old = $('photo').dataset.url; if (old) URL.revokeObjectURL(old);
  $('photo').hidden = !blob; if (blob) $('photo').src = $('photo').dataset.url = URL.createObjectURL(blob); $('photo').alt = n ? 'Your flower' : 'Your tree'; $('copy').textContent = 'Copy link'; $('picture').focus({ preventScroll: true });
}
async function copy(button, link) { let ok = true; try { await navigator.clipboard.writeText(link); } catch { ok = false; } button.textContent = ok ? 'Copied' : "Couldn't copy"; }
$('copy').onclick = () => copy($('copy'), parcel.link);
$('unshare').onclick = () => { const { n } = parcel; if (n) open(n); else home(); };

// ---- A flower arriving, as a link
$('arrive').onclick = () => { if (caughtUp() || garden.full) return; garden.meet(stranger(), true, NAMES[Math.floor(Math.random() * NAMES.length)]); home(); };
function arrive() {
  const text = location.hash.slice(1); if (!text) return false;
  history.replaceState(null, '', location.href.split('#')[0]);
  const { card, sent, from } = readLink(text), r = garden.full ? 'full' : garden.meet(card, sent, from);
  home(r === 'self' ? "That's one of your own flowers" : r === 'unknown' ? "That link didn't work. Ask them to send it again." : undefined); return true;
}
addEventListener('hashchange', arrive);
// Links can open in a new tab each time, so tabs keep up with each other.
function caughtUp() { if (!garden.sync()) return false; focus = null; tree.reload(); home(); return true; }
addEventListener('storage', caughtUp);
document.addEventListener('visibilitychange', () => { if (!document.hidden) caughtUp(); });
let sure; $('again').onclick = () => { if (!sure) { $('again').textContent = garden.trees.length > 1 ? 'Lose the whole orchard?' : 'Lose this tree?'; sure = setTimeout(() => { sure = null; $('again').textContent = 'Start over'; }, 3000); return; } clearTimeout(sure); sure = null; $('again').textContent = 'Start over'; garden.restart(); settleIn(HELLO); };
const HELLO = 'This flower is yours. Tap it.';

// ---- Touch: tap a flower, hold a branch, drag to look around, pinch to zoom. Pinching all the way out shows the orchard
const fingers = new Map(); let moved = 0, began = 0, holding = 0, squeeze = 1;
const spot = e => { const b = canvas.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
canvas.onpointerdown = e => {
  keys = false;
  if (!fingers.size) { moved = 0; squeeze = 1; began = e.clientY; } canvas.setPointerCapture(e.pointerId); const p = spot(e); fingers.set(e.pointerId, p); clearTimeout(holding); if (fingers.size > 1) { moved = 99; return; }
  if (!shown && !garden.pending) holding = setTimeout(() => { const n = moved <= 8 && fingers.size === 1 && tree.near(p.x, p.y, garden.nodes); if (n && !caughtUp()) { moved = 99; consider(n); navigator.vibrate?.(12); } }, 480);
};
canvas.onpointermove = e => {
  const was = fingers.get(e.pointerId); if (!was) return; const now = spot(e), other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
  if (other) {
    const mid = p => ({ x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 }), a = mid(was), b = mid(now), d = p => Math.hypot(p.x - other.x, p.y - other.y) || 1, f = d(now) / d(was);
    if (shown) { squeeze *= f; if (squeeze < .7) { fingers.clear(); home(); return; } }
    else if (tree.zoomBy(f, b.x, b.y) <= 1) { squeeze *= f; if (squeeze < .7 && garden.trees.length > 1 && !garden.pending && !cutting) { fingers.clear(); orchard(); return; } } else squeeze = 1;
    if (!shown) tree.pan(b.x - a.x, b.y - a.y);
  } else { moved += Math.hypot(now.x - was.x, now.y - was.y); if (moved > 8 && !shown) { tree.pan(now.x - was.x, now.y - was.y); tree.brush(now.x, now.y, now.x - was.x); } }
  fingers.set(e.pointerId, now);
};
canvas.onpointerup = e => { clearTimeout(holding); if (!fingers.delete(e.pointerId) || fingers.size) return;
  if (shown && moved > 8 && moved < 99 + Math.abs(e.clientY - began) * 2) { const by = e.clientY - began, next = by > 50 ? shown.kids[0] : by < -50 ? shown.parent : null; if (next) open(next); return; } // dragging along the stem
  if (moved > 8) return; const p = spot(e), n = tree.near(p.x, p.y, garden.nodes); if (n && n !== shown) choose(n); else if (!n && shown) home(); };
canvas.onpointercancel = e => { clearTimeout(holding); fingers.delete(e.pointerId); };
canvas.oncontextmenu = e => e.preventDefault();
canvas.addEventListener('wheel', e => { e.preventDefault(); if (shown) return; const p = spot(e); tree.zoomBy(Math.exp(-e.deltaY * .002), p.x, p.y); }, { passive: false });
canvas.onkeydown = e => {
  keys = true;
  if (/^Arrow/.test(e.key)) { const n = focus ?? garden.nodes[0], q = n.parent?.kids ?? [n], i = q.indexOf(n); focus = { ArrowUp: n.kids[0], ArrowDown: n.parent, ArrowLeft: q[i - 1], ArrowRight: q[i + 1] }[e.key] ?? n; if (shown && shown !== focus) open(focus); else if (garden.pending) choosing(focus); e.preventDefault(); }
  else if ((e.key === 'Enter' || e.key === ' ') && !shown) { if (garden.pending) $('here').click(); else choose(focus ?? garden.nodes[0]); e.preventDefault(); }
  else if (e.key === 'c' && !garden.pending) consider(focus ?? garden.nodes[0]);
};
addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!$('sheet').hidden) closeSheet(); else if (!$('picture').hidden) $('unshare').click(); else if (!$('orchard').hidden) $('leave').click(); else if (shown) $('back').click(); else if (cutting) home(); else if (garden.pending) $('drop').click(); });

// ---- Drawing
const paint = (o, t) => { const w = Math.min(600, Math.max(40, Math.round(o.el.clientWidth * sharp))); if (o.el.width !== w) o.el.width = o.el.height = w; else if (calm.matches && o.done === o.g) return; draw(o.el, o.g, calm.matches ? 3 : t, 1); o.done = o.g; };
let last = 0, count = 0;
function frame(ms) {
  requestAnimationFrame(frame); if (ms - last < 14) return; const t = ms / 1000; last = ms; count++;
  minis.forEach((m, i) => { if (!m.done || (count + i) % 3 === 0) paint(m, t); });
  if (PANELS.every(p => $(p).hidden)) {
    const top = $('gift').hidden ? $('say').textContent ? $('say').offsetTop + $('say').offsetHeight + 10 : 60 : $('gift').offsetTop + $('gift').offsetHeight + 14;
    tree.draw(t, { can: cutting, chosen: pair ? pair.n : keys && !shown ? focus : null, low: cutting ? $('snip').offsetHeight + 34 : 96, head: top, near: shown, sprouts: !$('sprouts').hidden, bloomAll: !!pair, ghost: pair });
  }
  if (plots.length) plots[count % plots.length].draw(t, PLOT);
}
addEventListener('resize', () => tree.resize());
tree.resize();
if (testing) {
  $('app').classList.add('testing');
  const fillTo = size => { for (const b of $('sizes').children) b.setAttribute('aria-pressed', String(Number(b.textContent) === size)); garden.restart(); focus = null; fill(garden, tree, size); tree.reload(); home(); };
  $('sizes').replaceChildren(...SIZES.map(n => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => fillTo(n); return b; })); fillTo(size);
} else { tree.reload(); if (!arrive()) home(garden.isNew && !garden.pending ? HELLO : undefined); }
requestAnimationFrame(frame);
