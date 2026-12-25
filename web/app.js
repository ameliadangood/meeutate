import { encodeCard, decodeCard } from './genome.js';
import { creature } from './creature.js';
import { allPrompts, promptFor, nameOf, iconOf, emojiCode } from './features.js';
import { startScanner } from './scanner.js';
import { openStore, createGame } from './state.js';

const app = document.getElementById('app');
let storage = null;
try { storage = window.localStorage; } catch { /* blocked: the store falls back to memory */ }
const game = createGame(openStore(storage));

const TALK = 10000; // how long before the creatures can be revealed, in ms
const NOTICES = {
  camera: "The camera isn't available here. Your phone's camera app can scan their code instead.",
  self: "That's your own code. Scan theirs instead.",
  bad: "That code didn't come through. Try scanning it again.",
  today: "You've already scanned them today. Try again tomorrow.",
};

let state, notice = '', kept = false, chosen = -1, stopCamera = null, revealTimer;

// el('p.soft', 'text') or el('button', {onclick}, child, ...). Strings always become text.
function el(tag, ...rest) {
  const [name, ...classes] = tag.split('.');
  const node = document.createElement(name);
  if (classes.length) node.className = classes.join(' ');
  for (const item of rest.flat()) {
    if (item == null || item === false) continue;
    if (item instanceof Node || typeof item === 'string') node.append(item);
    else for (const [k, v] of Object.entries(item)) k in node ? (node[k] = v) : node.setAttribute(k, v);
  }
  return node;
}
// The renderer only emits numbers and constants, so its markup is safe to insert.
const draw = (genome, label) => { const d = el('div.creature'); d.innerHTML = creature(genome, label); return d; };

function qr() {
  const link = location.href.split('#')[0] + '#' + encodeCard(state);
  const code = window.qrcode(0, 'M');
  code.addData(link);
  code.make();
  const n = code.getModuleCount(), quiet = 4;
  let d = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (code.isDark(y, x)) d += `M${x + quiet} ${y + quiet}h1v1h-1z`;
  const box = el('div.qr');
  box.innerHTML = `<svg viewBox="0 0 ${n + quiet * 2} ${n + quiet * 2}" role="img" aria-label="Your code" shape-rendering="crispEdges"><path d="${d}" fill="#000"/></svg>`;
  return box;
}

function myPrompts() {
  return el('details', el('summary', 'Questions you might get'), el('dl', allPrompts(state.genome).flatMap(({ trait, prompt }) => [
    el('dt', `${iconOf(trait, state.genome)} Your ${nameOf(trait, state.genome)}${state.changed.includes(trait) ? ' (new)' : ''}`), el('dd', prompt),
  ])));
}
function share() {
  const code = emojiCode(state.genome), text = el('p.emoji', code);
  const button = el('button', { onclick: async () => {
    try { await navigator.clipboard.writeText(code); button.textContent = 'Copied'; }
    catch { getSelection().selectAllChildren(text); button.textContent = 'Selected, now copy it'; }
    setTimeout(() => { button.textContent = 'Copy emoji'; }, 2000);
  } }, 'Copy emoji');
  return el('div.share', text, button);
}
const asNotice = text => el('p.note', { role: 'status' }, text);

function home() {
  return [
    notice && asNotice(notice),
    !game.saves && asNotice("This browser isn't saving your creature, so it will be lost when you close or leave this page."),
    kept && el('h1', 'Meet your new self'),
    !kept && !Object.keys(state.met).length && el('h1', 'This is your creature'),
    draw(state.genome, 'Your creature'),
    qr(),
    el('button.main', { onclick: () => scanTheirs() }, 'Scan a creature'),
    el('p.soft.center.hint', "New players can scan yours with their phone's camera."),
    share(),
    myPrompts(),
  ];
}

function scanTheirs() {
  const video = el('video', { muted: true, playsInline: true, 'aria-label': 'Camera' });
  notice = ''; kept = false;
  render(true, [el('h1', 'Point at their code'), el('div.camera', video), el('button.plain', { onclick: () => render() }, 'Cancel')]);
  stopCamera = startScanner(video, text => {
    const card = text.slice(text.indexOf('#') + 1);
    if (decodeCard(card)) scanned(card); // keep looking if it's some other code
  }, () => { notice = NOTICES.camera; render(); });
}

function meet(p) {
  // Someone who arrived by scanning has never seen their own creature.
  if (!p.begun) return [
    el('h1', 'This is your creature'),
    draw(state.genome, 'Your creature'),
    el('p.center.hint', 'Meet people to change it.'),
    el('button.main', { onclick: () => act(() => game.begin(p.id)) }, 'Start'),
  ];
  if (!p.revealed) {
    // If the clock moved backward, don't make anyone wait longer than usual.
    const passed = Math.abs(Date.now() - p.since), wait = passed < TALK;
    if (wait) revealTimer = setTimeout(() => render(false), TALK - passed + 30);
    return [el('div.ask',
      el('p.soft', 'Ask them:'),
      el('div.icon', { role: 'img', 'aria-label': `Their ${nameOf(p.asked, p.theirs)}` }, iconOf(p.asked, p.theirs)),
      el('h1.prompt', promptFor(p.asked, p.theirs)),
      el(wait ? 'button.main.filling' : 'button.main', { disabled: wait, style: `--passed:-${passed}ms;--talk:${TALK}ms`, onclick: () => act(() => game.reveal(p.id)) }, el('span', 'Reveal')))];
  }
  return [
    el('h1.hidden', 'Choose your new creature'),
    el(chosen < 0 ? 'div.trio' : 'div.trio.picked', p.kids.map((g, i) => el('button', { onclick: () => { chosen = i; render(false); }, 'aria-pressed': String(i === chosen) }, draw(g, `Option ${i + 1}`)))),
    el('button.main', { disabled: chosen < 0, onclick: () => { const i = chosen; act(() => { game.keep(p.id, i); kept = true; }); } }, 'Keep'),
  ];
}

function render(moved = true, screen = null) {
  stopCamera?.(); stopCamera = null;
  clearTimeout(revealTimer);
  const index = moved ? -1 : [...app.querySelectorAll('button')].indexOf(document.activeElement);
  const open = !moved && app.querySelector('details')?.open;
  app.replaceChildren(...(screen ?? (state.pending ? meet(state.pending) : home())).filter(Boolean));
  if (open) app.querySelector('details').open = true;
  if (moved) { scrollTo(0, 0); app.focus({ preventScroll: true }); }
  else app.querySelectorAll('button')[index]?.focus({ preventScroll: true });
}
function act(fn) {
  notice = ''; kept = false;
  fn();
  chosen = -1;
  state = game.load();
  render();
}
const scanned = (card, fromLink) => act(() => { notice = NOTICES[game.scan(card, fromLink)] ?? ''; });
function readLink() {
  const text = location.hash.slice(1);
  if (!text) return;
  // Clear the link so a refresh or a shared address doesn't replay the meeting.
  history.replaceState(null, '', location.href.split('#')[0]);
  scanned(text, true);
}

state = game.load();
render();
readLink();
addEventListener('hashchange', readLink);
// Another tab changed something, or a new day started while this one was open.
const refresh = () => { const before = JSON.stringify(state); state = game.load(); if (JSON.stringify(state) !== before) { chosen = -1; kept = false; render(); } };
addEventListener('storage', refresh);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { if (stopCamera) render(); } // don't leave the camera on in the background
  else refresh();
});
