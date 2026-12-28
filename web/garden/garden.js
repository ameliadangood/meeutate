// The screens. Everything happens on the tree: tap a flower to see its family, and grow or play from there.
import { express } from './genes.js';
import { draw } from './flower.js';
import { openGarden, writeLink } from './state.js';
import { SIZES, memory, fill } from './sample.js';
import { flowerPicture, treePicture } from './picture.js';
import { makeView } from './view.js';
import { makePlay } from './play.js';
import { myTurn } from './puzzle.js';
const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion:reduce)'), time = () => performance.now() / 1000;
let store = null; try { store = localStorage; } catch { /* blocked */ }
const size = Number(new URLSearchParams(location.search).get('test')), testing = SIZES.includes(size); if (testing) store = memory();
// When testing, you play both sides: your tree, and a made-up friend's.
let garden = openGarden(store), other = testing ? openGarden(memory()) : null;
const canvas = $('tree'), view = makeView(canvas, () => garden.nodes), sharp = Math.min(devicePixelRatio || 1, 2);
let focus = null, minis = [], parcel = null, tip = null;

const say = text => { $('say').textContent = text; }, friend = f => f?.name || 'your friend';
function flower(f, size, label) { const el = document.createElement('canvas'); el.style.width = el.style.height = size; el.setAttribute('role', 'img'); el.setAttribute('aria-label', label); minis.push({ el, now: express(f.g, f.v) }); return el; }

// ---- What's on screen
function clear(text = '') {
  minis = []; parcel = null; say(text); $('brood').replaceChildren();
  for (const id of ['picture', 'sheet', 'brood', 'reply', 'regrow', 'back', 'alone', 'play', 'share', 'again', 'arrive', 'games', 'list', 'sizes']) $(id).hidden = true;
  canvas.inert = false; puzzle.hide();
}
// The whole tree.
const going = () => garden.puzzles.filter(p => p.stage !== 'won').sort((a, b) => myTurn(b) - myTurn(a));
function home(text) {
  clear(); focus = null; view.look(null); const l = going(), mine = l.filter(p => p.stage !== 'sent').length;
  $('sizes').hidden = $('arrive').hidden = !testing; $('again').hidden = testing; $('share').hidden = false; $('games').hidden = !l.length; $('games').textContent = mine > 1 ? `Your turn in ${mine} puzzles` : mine ? 'Your turn in a puzzle' : l.length > 1 ? 'Your puzzles' : 'Your puzzle';
  say(text ?? (testing && garden.name === 'Terry' ? 'Testing: this is Terry’s tree' : garden.count < 3 ? 'Tap a flower to look closer' : ''));
}
// One flower and its family.
function open(n, text) {
  clear(); focus = n; const here = view.onTree(n); view.look(n); view.tip(tip = null); $('back').hidden = $('play').hidden = false; $('play').className = n.owed ? 'act' : 'act go';
  $('alone').hidden = !garden.rested; $('regrow').hidden = garden.rested; $('reply').hidden = !n.owed; $('reply').textContent = `Send it to ${friend(n.mate)}`;
  say(text ?? (!here ? 'No longer on your tree' : n.owed ? `${n.mate.name || 'Your friend'} doesn’t have this one yet` : n.parent ? '' : 'Your first flower'));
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

// ---- Growing with a friend. You solve a puzzle together, and what you grow joins both trees
const puzzle = makePlay({ garden: () => garden, testing, stale: caughtUp, leave: n => { if (n) view.reset(); home(); canvas.focus({ preventScroll: true }); }, send: p => askTurn(p) });
$('play').onclick = () => { if (!caughtUp()) askHow('invite', focus); };
$('reply').onclick = () => { if (!caughtUp()) askHow('reply', focus); };
$('games').onclick = () => { if (caughtUp()) return; const l = going(); if (l.length === 1) return puzzle.show(l[0]); clear(); $('list').hidden = false; canvas.inert = true; puzzle.list(l, p => { clear(); puzzle.show(p); }, () => home()); $('list').querySelector('button').focus({ preventScroll: true }); };
function arrive() {
  const text = location.hash.slice(1); if (!text) return false;
  history.replaceState(null, '', location.href.split('#')[0]); receive(text); return true;
}
function receive(text) {
  garden.sync(); view.reset(); const { what, node, p, old, fresh, theirs } = garden.receive(text);
  if (what === 'made') { clear(); focus = null; view.pair(node.parent, node.mate, node, () => home(`You and ${friend(node.mate)} made this`)); }
  else if (p) { clear(); focus = null; const name = p.them.name || 'Your friend'; puzzle.show(p, { node, text: old ? (myTurn(p) ? undefined : 'You’ve already played that turn') : fresh ? `${name} sent you a flower. Grow the target together: choose one of yours to mate with it` : theirs === 'graft' ? `${name} grafted the ringed flower. Choose its mate` : undefined }); }
  else if (what === 'again' && node) open(node, node.owed ? undefined : 'You already made this one together');
  else home({ again: 'You already finished that puzzle', mine: 'That’s your own flower. Send the link to a friend.', 'for them': 'That one’s for your friend. Send them the link.', 'not yours': 'That link is for a different tree. Open it where you started the puzzle.', unknown: 'That link didn’t work. Ask them to send it again.' }[what]);
}
// Testing: an invitation from the other tree, and handing a link to it.
$('arrive').onclick = () => receive(writeLink(other.invite(other.nodes[Math.floor(Math.random() * Math.min(12, other.nodes.length))]), other.name));
function swap(link) { [garden, other] = [other, garden]; receive(link.slice(link.indexOf('#') + 1)); }
addEventListener('hashchange', arrive);

// ---- Sending. An invitation or a flower can go as a picture or just a link. A turn is just a link, and a tree is just a picture
const site = () => location.origin + location.pathname, WORDS = { invite: 'Play a flower puzzle with me', reply: 'We made this flower! Open it to add it to your tree', tree: 'My tree so far' };
const linkTo = ({ kind, n }) => (kind === 'tree' ? site() : `${site()}#${writeLink(kind === 'invite' ? garden.invite(n) : garden.reply(n), garden.name)}`);
// Shares a puzzle's link. True once it's on its way. The first time, it asks for a nickname.
let named = false, asked = null;
async function askTurn(p) {
  const link = `${site()}#${writeLink(garden.turnLink(p), garden.name)}`; if (testing) { if (p.stage === 'send') p.stage = 'sent'; else if (p.stage === 'won') garden.nodes.filter(n => n.owed && garden.puzzleOf(n) === p).forEach(n => garden.told(n)); garden.save(); swap(link); return false; }
  if (!garden.name && !named) { named = true; if (!await new Promise(done => { asked = done; $('sheet').hidden = false; $('asPicture').hidden = $('pictureNote').hidden = true; $('nick').value = ''; $('asLink').textContent = 'Send the link'; $('nick').focus({ preventScroll: true }); })) { named = false; return false; } return askTurn(p); }
  if (navigator.share) try { await navigator.share({ url: link }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  try { await navigator.clipboard.writeText(link); } catch { toast('Couldn’t copy the link'); return false; } toast('Link copied. Paste it in a message'); return 'copied';
}
const toast = text => { $('toast').textContent = text; $('toast').hidden = false; clearTimeout(toast.off); toast.off = setTimeout(() => { $('toast').hidden = true; }, 4000); };
function askHow(kind, n) { if (testing && kind === 'invite') return swap(writeLink(garden.invite(n), garden.name)); parcel = { kind, n }; $('sheet').hidden = $('asPicture').hidden = $('pictureNote').hidden = false; $('nick').value = garden.name; $('asLink').textContent = 'Just the link'; $('asPicture').focus({ preventScroll: true }); }
const closeSheet = ok => { garden.name = $('nick').value; $('sheet').hidden = true; asked?.(ok === true); asked = null; };
$('sheet').onclick = e => { if (e.target === $('sheet')) closeSheet(); };
$('nick').onkeydown = e => { if (e.key === 'Enter') $('nick').blur(); };
function sent({ kind, n }) {
  if (kind === 'tree') return; if (kind === 'reply') garden.told(n); $('sheet').hidden = true;
  open(n, kind === 'invite' ? 'When they play their turn, they’ll send you a link' : 'Sent. It joins their tree when they open it.');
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
  if (asked) return closeSheet(true);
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
addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!$('sheet').hidden) closeSheet(); else if (!$('picture').hidden) $('unshare').click(); else if (puzzle.open) puzzle.back(); else if (!$('list').hidden) home(); else if (focus) $('back').click(); });

// ---- Drawing
const paint = (m, t) => { const w = Math.min(600, Math.max(40, Math.round(m.el.clientWidth * sharp))); if (m.el.width !== w) m.el.width = m.el.height = w; else if (calm.matches && m.done) return; draw(m.el, m.now, calm.matches ? 3 : t, 1); m.done = true; };
let last = 0, count = 0;
function frame(ms) {
  requestAnimationFrame(frame); if (ms - last < 14) return; const t = ms / 1000; last = ms; count++;
  minis.forEach((m, i) => { if (!m.done || (count + i) % 3 === 0) paint(m, t); });
  if (puzzle.open || !$('list').hidden) puzzle.frame(t); else if ($('picture').hidden) view.draw(t, { low: $('foot').offsetHeight + 26, alone: !$('brood').hidden });
}
addEventListener('resize', () => view.resize()); view.resize(); requestAnimationFrame(frame);
if (testing) {
  document.querySelector('main').classList.add('testing');
  const fillTo = size => { for (const b of $('sizes').children) b.setAttribute('aria-pressed', String(Number(b.textContent) === size)); for (const [g, name] of [[garden, 'Wren'], [other, 'Terry']]) { g.restart(); g.name = name; fill(g, size); } view.reset(); home(); };
  $('sizes').replaceChildren(...SIZES.map(n => { const b = document.createElement('button'); b.textContent = n; b.onclick = () => fillTo(n); return b; })); fillTo(size); arrive();
} else if (!arrive()) home(garden.isNew ? HELLO : undefined);
