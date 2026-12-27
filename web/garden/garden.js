// The screens. Everything happens on the tree: tap a flower to see its family, and grow or play from there.
import { express } from './genes.js';
import { draw } from './flower.js';
import { openGarden, writeLink } from './state.js';
import { SIZES, memory, fill, madeUp } from './sample.js';
import { flowerPicture, treePicture } from './picture.js';
import { makeView } from './view.js';
const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion:reduce)'), time = () => performance.now() / 1000;
let store = null; try { store = localStorage; } catch { /* blocked */ }
const size = Number(new URLSearchParams(location.search).get('test')), testing = SIZES.includes(size); if (testing) store = memory();
const garden = openGarden(store), canvas = $('tree'), view = makeView(canvas, () => garden.nodes), sharp = Math.min(devicePixelRatio || 1, 2);
let focus = null, minis = [], parcel = null, tip = null;

const say = text => { $('say').textContent = text; }, friend = f => f?.name || 'your friend';
function flower(f, size, label) { const el = document.createElement('canvas'); el.style.width = el.style.height = size; el.setAttribute('role', 'img'); el.setAttribute('aria-label', label); minis.push({ el, now: express(f.g, f.v) }); return el; }

// ---- What's on screen
function clear(text = '') {
  minis = []; parcel = null; say(text); $('brood').replaceChildren();
  for (const id of ['picture', 'gift', 'sheet', 'brood', 'reply', 'regrow', 'back', 'alone', 'play', 'share', 'drop', 'again', 'arrive', 'sizes']) $(id).hidden = true;
  canvas.inert = false;
}
// The whole tree. With an invitation in hand, you're choosing one of yours to mate with it.
function home(text) {
  clear(); focus = null; view.look(null); const g = garden.guest;
  if (g) {
    $('gift').hidden = $('drop').hidden = false; $('theirs').replaceChildren(flower(g, 'min(26vw,14dvh,110px)', 'Their flower'));
    $('giftSay').textContent = `From ${friend(g)}. Tap one of yours to make a new flower together.`; return;
  }
  $('sizes').hidden = !testing; $('again').hidden = testing; $('share').hidden = $('arrive').hidden = false; say(text ?? (garden.count < 3 ? 'Tap a flower to look closer' : ''));
}
// One flower and its family.
function open(n, text) {
  clear(); focus = n; view.look(n); view.tip(tip = null); $('back').hidden = false; const here = view.onTree(n), g = garden.guest;
  $('play').hidden = !here; $('play').textContent = g ? 'Mate these two' : 'Invite a friend'; $('play').className = n.owed && !g ? 'act' : 'act go';
  $('alone').hidden = !here || !!g || !garden.rested; $('regrow').hidden = !here || !!g || garden.rested;
  $('reply').hidden = !n.owed || !!g; $('reply').textContent = `Send it back to ${friend(n.mate)}`;
  say(text ?? (!here ? 'No longer on your tree' : n.owed && !g ? `${n.mate.name || 'Your friend'} doesn’t have this one yet` : n.parent || g ? '' : 'Your first flower'));
}

// ---- Growing alone: once a day, choose one of three
function choose() {
  if (caughtUp()) return; const n = focus; clear('Pick one to keep'); $('back').hidden = $('brood').hidden = false;
  $('brood').replaceChildren(...garden.brood(n).map((k, i) => { const b = document.createElement('button'); b.append(flower(k, 'min(29vw,20dvh,150px)', `Choice ${i + 1}`)); b.onclick = () => {
    if (caughtUp()) return; const r = b.getBoundingClientRect(), o = canvas.getBoundingClientRect(), kid = garden.grow(n, i);
    view.enter(kid, { x: r.left + r.width / 2 - o.left, y: r.top + r.height / 2 - o.top, r: r.width / 2.24 }); home(''); canvas.focus({ preventScroll: true });
  }; return b; }));
}
$('alone').onclick = $('regrow').onclick = choose;
$('back').onclick = () => { if (!$('brood').hidden) open(focus); else home(); canvas.focus({ preventScroll: true }); };

// ---- Growing with a friend
function pair(kid, then) { clear(); focus = null; view.pair(kid.parent, kid.mate, kid, then); }
$('play').onclick = () => {
  if (caughtUp()) return; if (!garden.guest) return askHow('invite', focus);
  const kid = garden.mate(focus); pair(kid, () => (kid.owed ? open(kid, `Send it back, so it joins ${kid.mate.name ? kid.mate.name + '’s' : 'their'} tree too`) : home('You made this together')));
};
$('reply').onclick = () => { if (!caughtUp()) askHow('reply', focus); };
$('drop').onclick = () => { garden.leave(); home(); };
$('arrive').onclick = () => { if (caughtUp()) return; garden.meet(madeUp()); home(); };
function arrive() {
  const text = location.hash.slice(1); if (!text) return false;
  history.replaceState(null, '', location.href.split('#')[0]); garden.sync(); view.reset();
  const { what, node } = garden.receive(text);
  if (what === 'made') pair(node, () => home(`You and ${friend(node.mate)} made this`));
  else if (what === 'again' && node) open(node, node.owed ? undefined : 'You already made this one together');
  else home({ again: 'You already made a flower from that link', mine: 'That’s your own flower. Send the link to a friend.', 'my reply': `That one’s for your friend. It’s already on your tree.`, 'not yours': 'That flower is for a different tree. Open it where you sent the invitation from.', unknown: 'That link didn’t work. Ask them to send it again.' }[what]);
  return true;
}
addEventListener('hashchange', arrive);

// ---- Sending. An invitation or a reply can go as a picture or just a link. A tree is just a picture
const site = () => location.origin + location.pathname, WORDS = { invite: 'Mate this with one of your flowers', reply: 'We made this flower! Open it to add it to your tree', tree: 'My tree so far' };
const linkTo = ({ kind, n }) => (kind === 'tree' ? site() : `${site()}#${writeLink(kind === 'invite' ? garden.invite(n) : garden.reply(n), garden.name)}`);
function askHow(kind, n) { parcel = { kind, n }; $('sheet').hidden = false; $('nick').value = garden.name; $('asLink').textContent = 'Just the link'; $('asPicture').focus({ preventScroll: true }); }
const closeSheet = () => { garden.name = $('nick').value; $('sheet').hidden = true; };
$('sheet').onclick = e => { if (e.target === $('sheet')) closeSheet(); };
$('nick').onkeydown = e => { if (e.key === 'Enter') $('nick').blur(); };
function sent({ kind, n }) {
  if (kind === 'tree') return; if (kind === 'reply') garden.told(n); $('sheet').hidden = true;
  open(n, kind === 'invite' ? 'When they send one back, open it here and it joins your tree' : 'Sent. It joins their tree when they open it.');
}
async function sendPicture(p) {
  const link = linkTo(p), text = `${WORDS[p.kind]}: ${link}`; let blob = null;
  $('share').disabled = true; try { blob = await (p.kind === 'tree' ? treePicture(garden.nodes) : flowerPicture(p.n)); } catch { /* the link still works */ } $('share').disabled = false;
  if (!navigator.share) return preview(p, link, blob);
  const files = blob && [new File([blob], p.kind === 'tree' ? 'tree.jpg' : 'flower.jpg', { type: blob.type })], all = files && { files, text };
  try { await navigator.share(all && navigator.canShare?.(all) ? all : { text }); sent(p); } catch (e) { if (e.name !== 'AbortError') preview(p, link, blob); }
}
$('share').onclick = () => { if (!caughtUp()) sendPicture({ kind: 'tree' }); };
$('asPicture').onclick = () => { closeSheet(); sendPicture(parcel); };
$('asLink').onclick = async () => {
  garden.name = $('nick').value; const p = parcel, link = linkTo(p);
  if (navigator.share) try { await navigator.share({ url: link }); return sent(p); } catch (e) { if (e.name === 'AbortError') return; }
  if (await copy($('asLink'), link) && p.kind === 'reply') garden.told(p.n);
};
// For browsers without a share menu.
function preview(p, link, blob) {
  clear(); parcel = { ...p, link }; $('picture').hidden = false; canvas.inert = true; const old = $('photo').dataset.url; if (old) URL.revokeObjectURL(old);
  $('photo').hidden = !blob; if (blob) $('photo').src = $('photo').dataset.url = URL.createObjectURL(blob); $('photo').alt = p.kind === 'tree' ? 'Your tree' : 'Your flower'; $('copy').textContent = 'Copy link'; $('picture').focus({ preventScroll: true });
}
async function copy(button, link) { let ok = true; try { await navigator.clipboard.writeText(link); } catch { ok = false; } button.textContent = ok ? 'Copied' : 'Couldn’t copy'; return ok; }
$('copy').onclick = async () => { const p = parcel; if (await copy($('copy'), p.link) && p.kind === 'reply') garden.told(p.n); };
$('unshare').onclick = () => { const { n } = parcel; if (n) open(n); else home(); };

// ---- Links can open in a new tab each time, so tabs keep up with each other
function caughtUp() { if (!garden.sync()) return false; view.reset(); home(); return true; }
addEventListener('storage', caughtUp);
document.addEventListener('visibilitychange', () => { if (!document.hidden) caughtUp(); });
const HELLO = 'This flower is yours. Tap it.'; let sure;
$('again').onclick = () => { if (!sure) { $('again').textContent = 'Lose this tree?'; sure = setTimeout(() => { sure = null; $('again').textContent = 'Start over'; }, 3000); return; } clearTimeout(sure); sure = null; $('again').textContent = 'Start over'; garden.restart(); view.reset(); home(HELLO); };

// ---- Touch and keys
canvas.onclick = e => {
  if (view.busy || !$('brood').hidden) return; const b = canvas.getBoundingClientRect(), n = view.near(e.clientX - b.left, e.clientY - b.top);
  if (n && n !== focus) open(n); else if (!n && focus) home();
};
canvas.onkeydown = e => {
  if (view.busy || !$('brood').hidden) return; const l = garden.nodes.filter(view.onTree), i = l.indexOf(tip);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (focus) { if (e.key === 'ArrowDown' && focus.parent) open(focus.parent); } else view.tip(tip = l[Math.max(0, Math.min(l.length - 1, i < 0 ? 0 : i + (e.key === 'ArrowDown' ? 1 : -1)))]); e.preventDefault(); }
  else if ((e.key === 'Enter' || e.key === ' ') && !focus) { open(tip ?? l[0]); e.preventDefault(); }
};
canvas.onblur = () => view.tip(tip = null);
addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!$('sheet').hidden) closeSheet(); else if (!$('picture').hidden) $('unshare').click(); else if (focus) $('back').click(); else if (garden.guest && !view.busy) $('drop').click(); });

// ---- Drawing
const paint = (m, t) => { const w = Math.min(600, Math.max(40, Math.round(m.el.clientWidth * sharp))); if (m.el.width !== w) m.el.width = m.el.height = w; else if (calm.matches && m.done) return; draw(m.el, m.now, calm.matches ? 3 : t, 1); m.done = true; };
let last = 0, count = 0;
function frame(ms) {
  requestAnimationFrame(frame); if (ms - last < 14) return; const t = ms / 1000; last = ms; count++;
  minis.forEach((m, i) => { if (!m.done || (count + i) % 3 === 0) paint(m, t); });
  if ($('picture').hidden) view.draw(t, { head: $('gift').hidden ? 60 : $('gift').offsetTop + $('gift').offsetHeight + 12, low: $('foot').offsetHeight + 26, alone: !$('brood').hidden, ring: !!garden.guest && !focus });
}
addEventListener('resize', () => view.resize()); view.resize();
if (testing) {
  document.querySelector('main').classList.add('testing');
  const fillTo = size => { for (const b of $('sizes').children) b.setAttribute('aria-pressed', String(Number(b.textContent) === size)); garden.restart(); fill(garden, size); view.reset(); home(); };
  $('sizes').replaceChildren(...SIZES.map(n => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => fillTo(n); return b; })); fillTo(size); arrive();
} else if (!arrive()) home(garden.isNew && !garden.guest ? HELLO : undefined);
requestAnimationFrame(frame);
