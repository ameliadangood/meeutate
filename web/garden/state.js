// What a phone remembers about its tree, and the rules for growing it. No drawing here.
import { randomId, isId } from '../genome.js';
import { starter, encode, decode, litter, mate } from './genes.js';
import { NOBODY } from './sample.js';
export const KEY = 'meeutate-garden-3', KEEP = 24; // how many flowers a tree holds. Fewer fit on a small screen

// ---- Links. Playing takes two: an invitation carries one of your flowers, and the reply carries what it became.
// invitation: i1, play, sender, flower, check.  reply: r1, play, sender, offspring, the sender's flower, check.
function check(text) { let h = 2166136261; for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; return h.toString(36).padStart(7, '0'); }
const FLOWER = 35, writeFlower = f => encode(f.g) + Math.round(f.v * 35).toString(36);
function readFlower(text) { const g = decode(text.slice(0, -1)), v = parseInt(text.slice(-1), 36) / 35; return text.length === FLOWER && g && v >= 0 ? { g, v } : null; }
const seal = body => body + check(body);
export const writeInvite = ({ play, id, g, v }) => seal('i1' + play + id + writeFlower({ g, v }));
export const writeReply = ({ play, id, kid, mate }) => seal('r1' + play + id + writeFlower(kid) + writeFlower(mate));
// Nicknames follow the flower. They're optional, and whatever arrives is only ever shown as plain text.
export const nick = s => (typeof s === 'string' ? [...s.replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 16).join('').trim() : '');
export const encodeName = s => btoa(String.fromCharCode(...new TextEncoder().encode(nick(s)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
export function decodeName(s) { try { return nick(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))); } catch { return ''; } }
export const writeLink = (card, name) => card + (nick(name) ? '-' + encodeName(name) : '');
export function readLink(text) {
  const kind = { i1: 'invite', r1: 'reply' }[text.slice(0, 2)], long = 2 + 20 + (kind === 'reply' ? 2 : 1) * FLOWER, card = text.slice(0, long + 7), tail = text.slice(long + 7);
  if (!kind || seal(card.slice(0, -7)) !== card || (tail && tail[0] !== '-')) return null;
  const play = card.slice(2, 12), id = card.slice(12, 22), one = readFlower(card.slice(22, 22 + FLOWER)), name = tail ? decodeName(tail.slice(1)) : '';
  if (!isId(play) || !isId(id) || !one) return null;
  if (kind === 'invite') return { kind, play, id, ...one, name };
  const mate = readFlower(card.slice(22 + FLOWER, -7)); return mate && { kind, play, id, kid: one, mate, name };
}

// ---- The tree. Each node is { s, g, v, parent, mate, play, owed, brood, at }, oldest first.
// `parent` is yours, and `mate` is the friend's flower { g, v, id, name }, or null if it grew alone. Flowers in `nodes` that have
// left the tree are kept only while something still on it descends from them.
// `owed` means a friend is still waiting for this one. `brood` is that day's three choices, { day, kids }, so looking again doesn't change them.
const today = () => new Date().toDateString(), unit = v => Number.isFinite(v) && v >= 0 && v <= 1;
const plant = () => ({ id: randomId(), nodes: [{ s: 0, g: starter(), v: 4 / 35, parent: null, mate: null, play: null, owed: false, brood: null, at: Date.now() }], count: 1, grew: 0, guest: null, sent: [], done: [] });
const packFlower = f => f && { ...f, g: encode(f.g) };
const pack = s => JSON.stringify({ ...s, guest: packFlower(s.guest), sent: s.sent.map(x => ({ ...x, n: x.n.s })), nodes: s.nodes.map(n => ({ ...n, g: encode(n.g), parent: n.parent?.s ?? null, mate: packFlower(n.mate), brood: n.brood && { day: n.brood.day, kids: n.brood.kids.map(packFlower) } })) });
function unpackFlower(f) { const g = decode(f?.g); if (!g || !unit(f.v)) throw new Error('bad flower'); return { ...f, g }; }
function unpack(text) {
  const raw = JSON.parse(text), at = new Map(); if (!isId(raw.id) || !raw.nodes?.length) throw new Error('not a garden');
  const nodes = raw.nodes.map(r => {
    const n = { ...unpackFlower(r), mate: r.mate && { ...unpackFlower(r.mate), name: nick(r.mate.name) }, parent: r.parent === null ? null : at.get(r.parent), brood: r.brood && { day: r.brood.day, kids: r.brood.kids.map(unpackFlower) } };
    if (!Number.isInteger(n.s) || n.parent === undefined) throw new Error('bad node'); at.set(n.s, n); return n;
  });
  return { id: raw.id, ...(raw.name && { name: nick(raw.name) }), nodes, count: raw.count, grew: raw.grew, guest: raw.guest && { ...unpackFlower(raw.guest), name: nick(raw.guest.name) }, sent: raw.sent.map(x => ({ ...x, n: at.get(x.n) })).filter(x => x.n), done: raw.done };
}

export function openGarden(store) {
  const read = () => { try { return store.getItem(KEY); } catch { return null; } };
  let last = null, state;
  const save = () => { last = pack(state); try { store.setItem(KEY, last); } catch { /* it still works until the page closes */ } };
  function load() {
    const text = read();
    if (text) try { state = unpack(text); last = text; return false; } catch { try { store.setItem(KEY + '-damaged', text); } catch { /* full */ } }
    state = plant(); save(); return true;
  }
  const isNew = load(), tree = () => state.nodes.slice(-KEEP).reverse();
  // Forget flowers that have left the tree and have no descendants on it. One you've sent out is kept, in case a reply comes.
  function prune() {
    const keep = new Set(); for (let n of [...state.nodes.slice(-KEEP), ...state.sent.map(x => x.n)]) for (; n && !keep.has(n); n = n.parent) keep.add(n);
    state.nodes = state.nodes.filter(n => keep.has(n));
  }
  function add(parent, { g, v }, mate = null, play = null, owed = false) {
    const n = { s: state.count++, g, v, parent, mate, play, owed, brood: null, at: Date.now() };
    state.nodes.push(n); prune(); save(); return n;
  }
  const finish = key => { state.done = [...state.done, key].slice(-300); };
  return {
    isNew, save,
    get nodes() { return tree(); }, get count() { return state.count; }, get guest() { return state.guest; },
    get name() { return state.name ?? ''; }, set name(s) { state.name = nick(s); save(); },
    // Another tab may have grown the tree. True if this one had to catch up.
    sync() { const text = read(); if (!text || text === last) return false; load(); return true; },
    // Alone, something can grow once a day, from any flower on the tree or in a family. The same goes for mating.
    get rested() { return !state.grew || new Date(state.grew).toDateString() !== today(); },
    brood(n) { if (n.brood?.day !== today()) { n.brood = { day: today(), kids: litter(n.g, n.v) }; save(); } return n.brood.kids; },
    grow(n, pick) { const kid = (n.brood?.kids ?? this.brood(n))[pick]; n.brood = null; state.grew = Date.now(); return add(n, kid); },
    // An invitation is good for as many friends as open it, but only once each. The same flower gets a new one each day.
    invite(n) {
      let x = state.sent.find(x => x.n === n && x.day === today()); if (!x) { x = { play: randomId(), n, day: today() }; state.sent = [...state.sent, x].slice(-60); save(); }
      return writeInvite({ play: x.play, id: state.id, g: n.g, v: n.v });
    },
    reply: n => writeReply({ play: n.play, id: state.id, kid: n, mate: n.parent }),
    told(n) { n.owed = false; save(); },
    meet(guest) { state.guest = guest; save(); },
    leave() { state.guest = null; save(); },
    mate(n) {
      const { play, id, g, v, name } = state.guest; state.guest = null; finish(play + id);
      return add(n, mate(n, { g, v }), { g, v, id, name: nick(name) }, play, id !== NOBODY);
    },
    // Opens a link. Says what happened, with the flower it's about, if there is one.
    receive(text) {
      const r = readLink(text); if (!r) return { what: 'unknown' };
      const old = state.nodes.find(n => n.play === r.play && n.mate?.id === r.id), done = state.done.includes(r.play + r.id);
      if (r.id === state.id) return { what: r.kind === 'invite' ? 'mine' : 'my reply' };
      if (done) return { what: 'again', node: old };
      if (r.kind === 'invite') { const { kind, ...guest } = r; this.meet(guest); return { what: 'invited' }; }
      const x = state.sent.find(x => x.play === r.play); if (!x) return { what: 'not yours' };
      finish(r.play + r.id); return { what: 'made', node: add(x.n, r.kid, { ...r.mate, id: r.id, name: r.name }, r.play) };
    },
    restart() { const { name } = state; state = { ...plant(), ...(name && { name }) }; save(); },
  };
}
