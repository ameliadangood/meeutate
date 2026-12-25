// The screens: the tree, one flower up close, and meeting someone.
import { startScanner } from '../scanner.js';
import { stranger, express } from './genes.js';
import { draw } from './flower.js';
import { openGarden, decodeCard, branchOf } from './state.js';
import { QUESTIONS } from './questions.js';
import { SIZES, memory, fill } from './sample.js';
import { flowerPicture, treePicture } from './picture.js';
import { makeTree } from './tree.js';
const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion:reduce)'), time = () => performance.now() / 1000;
let store = null; try { store = localStorage; } catch { /* blocked */ }
const size = Number(new URLSearchParams(location.search).get('test') ?? document.documentElement.dataset.test), testing = SIZES.includes(size); if (testing) store = memory();
const garden = openGarden(store), canvas = $('tree'), tree = makeTree(canvas, () => garden.nodes);
let focus = null, shown = null, sharing = null, fresh = [], cutting = null, plots = [], big = null, minis = [], stopCamera = null, opened = 0, sharp = Math.min(devicePixelRatio || 1, 2), soon;

const say = text => { $('say').textContent = text; };
const mine = n => express(n.g, n.v), guest = () => express(garden.pending.g, garden.pending.v);
function flower(g, size, label) { const el = document.createElement('canvas'); el.style.width = el.style.height = size; el.setAttribute('role', 'img'); el.setAttribute('aria-label', label); minis.push({ el, g }); return el; }
const newest = () => garden.leaves().reduce((a, b) => (b.at >= a.at ? b : a));

// ---- Moving between screens
const PANELS = ['inside', 'meeting', 'scanning', 'orchard', 'litter', 'asking', 'picture'];
const talk = () => (garden.pending?.sent ? 5000 : 10000); // how long before a graft can be revealed, in ms
function screen(name) {
  stopCamera?.(); stopCamera = null; clearTimeout(soon); minis = []; plots = []; big = null; if (name !== 'inside') shown = null; say('');
  for (const p of PANELS) $(p).hidden = p !== name;
  $('low').inert = $('snip').inert = canvas.inert = $('showTree').inert = $('again').inert = $('toOrchard').inert = !!name;
}
// The tree. With someone's flower in hand, it asks where to branch.
function home(text) {
  focus = cutting = null; screen(null); $('snip').hidden = true; $('toOrchard').hidden = garden.trees.length < 2; $('low').hidden = !garden.pending; $('showTree').hidden = testing || !!garden.pending || garden.nodes.length < 2;
  if (garden.pending) $('theirs').replaceChildren(flower(guest(), '60px', 'Their flower'));
  if (fresh.length) { tree.grew(fresh, time()); fresh = []; } // whatever grew while you were up close grows in now
  say(text ?? (garden.full ? 'This tree is full. Take a cutting to make room.' : garden.ready && !garden.pending ? 'This tree is ready for a cutting' : !garden.pending && garden.nodes.length < 4 ? 'Tap a flower to look closer' : ''));
}
function bloom(el, g, bud = false) { big = { el, g, bud }; opened = time(); }
// One flower up close. This is where everything happens.
function open(n, text = '') {
  shown = n; screen('inside');
  const link = (k, label) => { const b = document.createElement('button'); b.append(flower(mine(k), '64px', label)); b.onclick = () => open(k); return b; };
  $('kids').replaceChildren(...n.kids.map(k => link(k, 'What grew from it')));
  const from = []; if (n.parent) from.push(link(n.parent, 'What it grew from')); else if (n.stock) from.push(flower(express(n.stock.g, n.stock.v), '64px', 'What it was cut from')); if (n.theirs) { const d = document.createElement('div'); d.className = 'theirs'; d.append(flower(express(n.theirs, n.tv), '64px', "Someone else's flower")); from.push(d); }
  $('folks').replaceChildren(...from); $('s1').style.visibility = n.kids.length ? '' : 'hidden'; $('s2').style.visibility = from.length ? '' : 'hidden';
  const holding = !!garden.pending; $('evolve').hidden = holding || !!n.kids.length; $('meet').hidden = holding; $('here').hidden = !holding; $('cutting').hidden = holding || !n.parent;
  $('evolve').disabled = $('meet').disabled = garden.full; $('insideSay').textContent = text;
  bloom($('big'), mine(n)); $('inside').focus({ preventScroll: true });
}

// ---- Growing
// Alone: three to choose from. Backing out keeps the same three.
function choose(n) {
  screen('litter'); shown = n;
  $('brood').replaceChildren(...garden.brood(n).map((g, i) => { const b = document.createElement('button'); b.append(flower(express(g, garden.vitality), 'min(30vw,24dvh,150px)', `Choice ${i + 1}`)); b.onclick = () => { if (caughtUp()) return; const kid = garden.evolve(n, tree.direction(n, false), i); if (kid) fresh.push(kid); open(kid ?? n); }; return b; }));
  $('parent').replaceChildren(flower(mine(n), 'min(30vw,24dvh,150px)', 'What they grew from')); $('litter').focus({ preventScroll: true });
}
$('evolve').onclick = () => { if (!caughtUp()) choose(shown); };
$('unpick').onclick = () => open(shown);
// With someone: the graft takes while you talk, then it opens.
function graft(n) { if (caughtUp()) return; if (garden.graft(n)) ask(); else home(); }
function ask() {
  const { g, q, at } = garden.pending.graft, TALK = talk(), passed = Math.max(0, Math.min(TALK, Date.now() - at));
  screen('asking'); $('askSay').textContent = garden.pending.sent ? 'Something to ask them' : 'Ask them out loud'; $('question').textContent = QUESTIONS[q]; $('reveal').disabled = true; $('reveal').style.cssText = `--passed:-${passed}ms;--talk:${TALK}ms`;
  $('reveal').classList.remove('filling'); void $('reveal').offsetWidth; $('reveal').classList.add('filling');
  bloom($('bud'), express(g, garden.rise), true); $('asking').focus({ preventScroll: true });
}
$('reveal').onclick = () => { if (caughtUp()) return; const { sent, graft: { n } } = garden.pending, kid = garden.branch(n, tree.direction(n, true)); if (!kid) return home(); fresh.push(kid); open(kid, sent ? 'Share it to show them what it became' : 'Now let them scan yours'); };
$('ungraft').onclick = () => { garden.leave(); home(); };
$('here').onclick = () => graft(shown);
const carryOn = () => (garden.pending.graft ? ask() : theirs());
$('drop').onclick = () => { garden.leave(); home(); };

// ---- Cutting: the branch lights up on the tree, and nothing happens until you say so
function consider(n) {
  if (!n.parent) return; home(''); cutting = branchOf(n); $('snip').hidden = false; $('toOrchard').hidden = $('showTree').hidden = true; const days = garden.wait;
  $('snipSay').textContent = days ? `You can take your next cutting in ${days} ${days === 1 ? 'day' : 'days'}` : 'Plant this branch as its own tree?';
  $('cut').textContent = days ? 'Test: cut anyway' : 'Cut and plant'; $('cut').className = days ? 'act' : 'act go';
}
$('cutting').onclick = () => { if (!caughtUp()) consider(shown); };
$('keep').onclick = () => home();
$('cut').onclick = () => { const n = cutting[0]; if (caughtUp()) return; if (garden.cut(n, true)) settleIn('Your cutting has taken root', true); };
// Shows whichever tree is current. A new cutting grows in from the ground.
function settleIn(text, planted) { sharing = null; fresh = []; tree.reload(); if (planted) tree.grew(garden.nodes.slice(1), time()); home(text); }

// ---- The orchard
function orchard() {
  if (caughtUp()) return; screen('orchard');
  $('plots').replaceChildren(...garden.trees.map((nodes, i) => { const b = document.createElement('button'), c = document.createElement('canvas'); b.setAttribute('aria-label', `Tree ${i + 1}, ${nodes.length} ${nodes.length === 1 ? 'flower' : 'flowers and rings'}`); if (i === garden.now) b.setAttribute('aria-current', 'true'); b.append(c); b.onclick = () => { if (caughtUp()) return; garden.visit(i); settleIn(); }; plots.push(makeTree(c, () => nodes)); return b; }));
  for (const p of plots) { p.resize(); p.reload(30); } plots.forEach(p => p.draw(time(), PLOT)); $('orchard').focus({ preventScroll: true });
}
const PLOT = { low: 18, head: 14, bare: true };
$('toOrchard').onclick = orchard; $('leave').onclick = () => home();

// ---- Sharing: a picture, and for a flower, a link that lets someone graft it
let parcel = null;
const here = () => location.origin + location.pathname;
async function picture(n) {
  screen('picture'); const mail = parcel = { n, link: n ? `${here()}#sent-${garden.card(n)}` : here(), file: null };
  $('photo').removeAttribute('src'); $('photo').alt = n ? 'Your flower' : 'Your tree'; $('inPerson').hidden = !n; $('copy').textContent = 'Copy link'; $('send').hidden = !navigator.share; $('send').disabled = true; $('picture').focus({ preventScroll: true });
  const blob = await (n ? flowerPicture(n) : treePicture(garden.nodes)); if (parcel !== mail) return;
  if (blob) { mail.file = new File([blob], n ? 'flower.jpg' : 'tree.jpg', { type: blob.type }); const old = $('photo').dataset.url; if (old) URL.revokeObjectURL(old); $('photo').src = $('photo').dataset.url = URL.createObjectURL(blob); }
  $('send').disabled = false;
}
$('send').onclick = async () => {
  const { n, link, file } = parcel, text = `${n ? 'Graft this flower onto your tree' : 'My tree so far'}: ${link}`, all = file && { files: [file], text };
  try { await navigator.share(all && navigator.canShare?.(all) ? all : { text }); } catch { /* they changed their mind */ }
};
$('copy').onclick = async () => { let ok = true; try { await navigator.clipboard.writeText(parcel.link); } catch { ok = false; } $('copy').textContent = ok ? 'Copied' : "Couldn't copy the link"; };
$('inPerson').onclick = () => share(parcel.n);
$('unshare').onclick = () => { if (parcel.n) open(parcel.n); else home(); };
$('showTree').onclick = () => { if (!caughtUp()) picture(null); };

// ---- Meeting
function share(n) {
  sharing = n; screen('meeting'); $('card').hidden = $('scan').hidden = $('stranger').hidden = false; $('branch').hidden = $('elsewhere').hidden = $('yours').hidden = true; $('back').textContent = 'Back'; $('meetSay').textContent = 'Let them scan yours';
  $('flower').replaceChildren(flower(mine(n), 'min(44vw,var(--mine))', 'Your flower'));
  const q = window.qrcode(0, 'M'); q.addData(here() + '#' + garden.card(n)); q.make();
  const m = q.getModuleCount(); let d = ''; for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) if (q.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
  $('card').innerHTML = `<svg viewBox="0 0 ${m + 8} ${m + 8}" shape-rendering="crispEdges" role="img" aria-label="Your code"><path d="${d}"/></svg>`;
}
function theirs(first = false) { // a moment with their flower
  const from = sharing ?? (garden.nodes.length === 1 ? garden.nodes[0] : null);
  screen('meeting'); sharing = from; $('card').hidden = $('scan').hidden = $('stranger').hidden = true; $('branch').hidden = !from; $('elsewhere').hidden = !!from && garden.nodes.length === 1; $('elsewhere').className = from ? 'small' : 'act go'; $('elsewhere').textContent = from ? 'Graft somewhere else' : 'Choose where to graft'; $('back').textContent = 'Not now'; $('meetSay').textContent = first ? 'This flower is for you. The small one is yours.' : garden.pending.sent ? 'A flower for you' : 'Their flower';
  const el = flower(guest(), 'min(80vw,42dvh,420px)', 'Their flower'); minis = []; $('flower').replaceChildren(el);
  $('yours').hidden = !from; if (from) $('yours').replaceChildren(flower(mine(from), '68px', 'Your flower'));
  bloom(el, guest()); $('meeting').focus({ preventScroll: true });
}
function met(text, sent = false) {
  const first = sent && garden.isNew;
  const result = garden.full ? 'full' : garden.meet(decodeCard(text.slice(text.indexOf('#') + 1)), sent);
  if (result === 'met') theirs(first); return result;
}
$('meet').onclick = () => { if (!caughtUp()) picture(shown); };
$('stranger').onclick = () => { garden.meet(stranger()); theirs(); };
$('branch').onclick = () => graft(sharing);
$('elsewhere').onclick = () => home();
$('back').onclick = () => { if (garden.pending) garden.leave(); if (sharing) open(sharing); else home(); };
$('scan').onclick = () => {
  screen('scanning'); $('scanSay').textContent = 'Point at their code';
  stopCamera = startScanner($('video'), text => { const r = met(text); if (r === 'self') $('scanSay').textContent = "That's your own code"; else if (r === 'unknown') $('scanSay').textContent = "That's a different kind of code"; },
    () => { $('scanSay').textContent = "The camera isn't available here. Open your phone's own camera app and point it at their code."; });
};
$('stop').onclick = () => share(sharing ?? newest());
$('close').onclick = () => { home(); canvas.focus({ preventScroll: true }); };
let sure; $('again').onclick = () => { if (!sure) { $('again').textContent = garden.trees.length > 1 ? 'Lose the whole orchard?' : 'Lose this tree?'; sure = setTimeout(() => { sure = null; $('again').textContent = 'Start over'; }, 3000); return; } clearTimeout(sure); sure = null; $('again').textContent = 'Start over'; garden.restart(); sharing = null; fresh = []; tree.reload(); begin(); };

// ---- Other tabs: scanning with the phone's camera app opens a new one each time.
function caughtUp() { if (!garden.sync()) return false; sharing = null; fresh = []; tree.reload(); if (garden.pending) carryOn(); else home(); return true; }
addEventListener('storage', caughtUp);
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (stopCamera) share(sharing ?? newest()); } else caughtUp(); });
function arrive() {
  const text = location.hash.slice(1); if (!text) return false;
  history.replaceState(null, '', location.href.split('#')[0]);
  const sent = text.startsWith('sent-'), r = met(sent ? text.slice(5) : text, sent); if (r !== 'met') home(r === 'self' ? "That's one of your own flowers" : r === 'full' ? undefined : sent ? "That link didn't work. Ask them to send it again." : "That code didn't work. Try scanning it again."); return true;
}
addEventListener('hashchange', arrive);

// ---- Touch: tap a node, pinch to zoom, drag to look around
const fingers = new Map(); let moved = 0;
const spot = e => { const b = canvas.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; };
canvas.onpointerdown = e => { if (!fingers.size) moved = 0; canvas.setPointerCapture(e.pointerId); fingers.set(e.pointerId, spot(e)); if (fingers.size > 1) moved = 99; };
canvas.onpointermove = e => {
  const was = fingers.get(e.pointerId); if (!was) return; const now = spot(e), other = [...fingers].find(([id]) => id !== e.pointerId)?.[1];
  if (other) { const mid = p => ({ x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 }), a = mid(was), b = mid(now), d = p => Math.hypot(p.x - other.x, p.y - other.y) || 1; tree.zoomBy(d(now) / d(was), b.x, b.y); tree.pan(b.x - a.x, b.y - a.y); }
  else { moved += Math.hypot(now.x - was.x, now.y - was.y); if (moved > 8) { tree.pan(now.x - was.x, now.y - was.y); tree.brush(now.x, now.y, now.x - was.x); } }
  fingers.set(e.pointerId, now);
};
canvas.onpointerup = e => { if (!fingers.delete(e.pointerId) || fingers.size || moved > 8) return; const p = spot(e); const n = tree.near(p.x, p.y, garden.nodes); if (!n) return; if (cutting) consider(n); else open(n); };
canvas.onpointercancel = e => fingers.delete(e.pointerId);
canvas.addEventListener('wheel', e => { e.preventDefault(); const p = spot(e); tree.zoomBy(Math.exp(-e.deltaY * .002), p.x, p.y); }, { passive: false });
canvas.onkeydown = e => {
  if (/^Arrow/.test(e.key)) { const n = focus ?? garden.nodes[0], q = n.parent?.kids ?? [n], i = q.indexOf(n); focus = { ArrowUp: n.kids[0], ArrowDown: n.parent, ArrowLeft: q[i - 1], ArrowRight: q[i + 1] }[e.key] ?? n; e.preventDefault(); }
  else if (e.key === 'Enter' || e.key === ' ') { const n = focus ?? garden.nodes[0]; if (cutting) consider(n); else open(n); e.preventDefault(); }
};
addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!$('picture').hidden) $('unshare').click(); else if (!$('litter').hidden) $('unpick').click(); else if (!$('asking').hidden) $('ungraft').click(); else if (shown) $('close').click(); else if (!$('scanning').hidden) $('stop').click(); else if (!$('meeting').hidden) $('back').click(); else if (!$('orchard').hidden) $('leave').click(); else if (cutting) home(); else if (garden.pending) $('drop').click(); });

// ---- Drawing
const paint = (o, t, how) => { const w = Math.min(900, Math.max(40, Math.round(o.el.clientWidth * sharp))); if (o.el.width !== w) o.el.width = o.el.height = w; else if (calm.matches && o.done === o.g) return; draw(o.el, o.g, calm.matches ? 3 : t, how); o.done = o.g; };
let last = 0, slow = 0, count = 0;
function frame(ms) {
  requestAnimationFrame(frame); if (ms - last < 14) return;
  const gap = ms - last, t = ms / 1000; last = ms; count++;
  if (big) { // draw less if the phone can't keep up
    slow = gap > 55 && gap < 500 ? slow + 1 : Math.max(0, slow - 1); if (slow > 20 && sharp > .8) { sharp *= .75; slow = 0; }
    const a = Math.max(0, Math.min(1, (t - opened) / 1.1)); paint(big, t, big.bud ? (calm.matches ? .2 : .19 + .025 * Math.sin(t * 2.2)) : calm.matches ? 1 : .15 + .85 * a * a * (3 - 2 * a));
  }
  if (!$('asking').hidden) { const g = garden.pending?.graft, wait = !g || (Date.now() - g.at < talk() && Date.now() >= g.at); if ($('reveal').disabled !== wait) $('reveal').disabled = wait; }
  minis.forEach((m, i) => { if (!m.el.width || !m.done || (count + i) % 3 === 0) paint(m, t, 1); });
  if (PANELS.every(p => $(p).hidden)) tree.draw(t, { can: cutting ?? (garden.pending && garden.nodes), chosen: focus, low: Math.max($('low').offsetHeight, $('snip').offsetHeight) + 56, head: $('say').textContent ? $('say').offsetTop + $('say').offsetHeight + 10 : 60 });
  if (plots.length) plots[count % plots.length].draw(t, PLOT);
}
addEventListener('resize', () => tree.resize());
const begin = () => open(garden.nodes[0], 'This flower is yours');
tree.resize();
if (testing) {
  $('app').classList.add('testing');
  const grow = size => { for (const b of $('sizes').children) b.setAttribute('aria-pressed', String(Number(b.textContent) === size)); garden.restart(); sharing = null; fresh = []; fill(garden, tree, size); tree.reload(); home(); };
  $('again').hidden = true; $('sizes').hidden = false;
  $('sizes').replaceChildren(...SIZES.map(n => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => grow(n); return b; })); grow(size);
}
if (!testing) tree.reload();
if (!testing && !arrive()) { if (garden.pending) carryOn(); else if (garden.isNew) begin(); else home(); }
requestAnimationFrame(frame);
