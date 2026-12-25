// What a phone remembers about its tree, and the rules for growing it. No drawing here.
import { randomId, isId } from '../genome.js';
import { starter, encode, decode, litter, mix, mixDepth } from './genes.js';
export const KEY = 'meeutate-garden-2', OLD = 'meeutate-garden-1', MOST = 400, READY = 50, WEEK = 7; // MOST is per tree

// ---- The code one phone shows another: a version, a random ID, a flower, its vitality, and a check for damage.
function check(text) { let h = 2166136261; for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; return (h % 1296).toString(36).padStart(2, '0'); }
export const encodeCard = (id, g, v) => { const body = 'f2' + id + encode(g) + Math.round(v * 35).toString(36); return body + check(body); };
export function decodeCard(text) {
  if (typeof text !== 'string' || !text.startsWith('f2') || check(text.slice(0, -2)) !== text.slice(-2)) return null;
  const id = text.slice(2, 12), g = decode(text.slice(12, -3)), v = parseInt(text.at(-3), 36) / 35;
  return isId(id) && g && v >= 0 ? { id, g, v } : null;
}

// ---- Nicknames travel inside links, after the flower. They're optional, and whatever arrives is only ever shown as plain text.
export const nick = s => (typeof s === 'string' ? [...s.replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 16).join('').trim() : '');
export const encodeName = s => btoa(String.fromCharCode(...new TextEncoder().encode(nick(s)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
export function decodeName(s) { try { return nick(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))); } catch { return ''; } }

// What follows the # in a link: maybe 'sent-', then a flower, then maybe a nickname.
export const writeLink = (card, name) => `sent-${card}${nick(name) ? '-' + encodeName(name) : ''}`;
const LONG = 49; // a flower's code is always this long
export function readLink(text) {
  const sent = text.startsWith('sent-'), rest = sent ? text.slice(5) : text, tail = rest.slice(LONG);
  return { card: tail && tail[0] !== '-' ? null : decodeCard(rest.slice(0, LONG)), sent, from: tail ? decodeName(tail.slice(1)) : '' };
}

// ---- Vitality. Meeting people raises it, someone new the most. After a few quiet days it slowly sinks, halving every three weeks.
const DAY = 864e5, unit = v => Number.isFinite(v) && v >= 0 && v <= 1;
export const NEW = .22, AGAIN = .06;
export const fade = (v, days) => v * Math.pow(.5, Math.max(0, days - 3) / 21);
const lift = (v, by) => v + (1 - v) * by;

// ---- The orchard: one or more trees. Each node is { g, v, parent, kids, theirs, tv, who, from, stock, brood, at, dir, x, y }.
// `from` is the nickname that came with their flower, if any.
// `v` is how unfolded the flower is, up to the tree's vitality the day it grew. It never changes, so old flowers keep their look.
// `tv` is how vital their flower was that day. `stock` is what the first node of a cutting was cut from.
// `brood` is that day's litter, { day, kids: [{ g, v }] }, kept so that looking again doesn't change it.
const UP = -Math.PI / 2;
const plant = () => ({ id: randomId(), trees: [[{ g: starter(), v: 0, parent: null, kids: [], theirs: null, who: null, stock: null, brood: null, at: Date.now(), dir: UP, x: 0, y: 0 }]], now: 0, pending: null, v: 0, met: Date.now(), cut: 0, grew: 0 });
const short = x => +x.toFixed(4);
function packTree(nodes) {
  const place = new Map(nodes.map((n, i) => [n, i]));
  return nodes.map(n => ({ g: encode(n.g), v: short(n.v), p: place.get(n.parent) ?? -1, at: n.at, d: +n.dir.toFixed(3), x: Math.round(n.x), y: Math.round(n.y), ...(n.theirs && { t: encode(n.theirs), w: n.who, tv: n.tv, ...(n.from && { f: n.from }) }), ...(n.brood && { b: n.brood.kids.map(k => encode(k.g)), bv: n.brood.kids.map(k => short(k.v)), bd: n.brood.day }), ...(n.stock && { s: encode(n.stock.g), sv: short(n.stock.v) }) }));
}
const pack = s => JSON.stringify({ id: s.id, ...(s.name && { name: s.name }), v: short(s.v), met: s.met, cut: s.cut, grew: s.grew, now: s.now, pending: s.pending && { id: s.pending.id, g: encode(s.pending.g), v: s.pending.v, ...(s.pending.sent && { sent: 1 }), ...(s.pending.from && { from: s.pending.from }) }, trees: s.trees.map(packTree) });
const num = Number.isFinite;
function unpackTree(list) {
  const nodes = []; let earned = 0;
  if (!list.length) throw new Error('not a tree');
  for (const r of list) {
    const g = decode(r.g), parent = nodes[r.p] ?? null, stock = decode(r.s), kids = Array.isArray(r.b) && Array.isArray(r.bv) && r.b.length === 3 ? r.b.map((b, i) => ({ g: decode(b), v: r.bv[i] })) : null;
    if (!g || (nodes.length && !parent) || ![r.at, r.d, r.x, r.y].every(num)) throw new Error('bad node');
    if (r.t) earned = lift(earned, NEW); // for trees from before flowers kept their vitality
    const n = { g, v: unit(r.v) ? r.v : earned, parent, kids: [], theirs: r.t ? decode(r.t) : null, who: r.w ?? null, from: nick(r.f), tv: unit(r.tv) ? r.tv : 1, stock: stock && { g: stock, v: unit(r.sv) ? r.sv : 1 }, brood: kids?.every(k => k.g && unit(k.v)) ? { day: r.bd, kids } : null, at: r.at, dir: r.d, x: r.x, y: r.y };
    parent?.kids.push(n); nodes.push(n);
  }
  return { nodes, earned };
}
function unpack(text) {
  const raw = JSON.parse(text); if (!isId(raw.id)) throw new Error('not a garden');
  const read = (raw.trees ?? [raw.nodes]).map(unpackTree), trees = read.map(r => r.nodes), g = decode(raw.pending?.g); // it used to hold a single tree
  if (!trees.length) throw new Error('no trees');
  return { id: raw.id, name: nick(raw.name), trees, now: trees[raw.now] ? raw.now : 0, v: unit(raw.v) ? raw.v : read[0].earned, met: num(raw.met) ? raw.met : Date.now(), cut: num(raw.cut) ? raw.cut : 0, grew: num(raw.grew) ? raw.grew : 0, pending: g && isId(raw.pending.id) ? { id: raw.pending.id, g, v: unit(raw.pending.v) ? raw.pending.v : 1, sent: !!raw.pending.sent, from: nick(raw.pending.from) } : null };
}
// A node and everything that grew from it, in an order where parents come first.
export const branchOf = n => { const all = [n]; for (let i = 0; i < all.length; i++) all.push(...all[i].kids); return all; };

export function openGarden(store) {
  const read = () => { try { return store.getItem(KEY) ?? store.getItem(OLD); } catch { return null; } };
  let last = null, state;
  const tree = () => state.trees[state.now], wait = () => Math.max(0, Math.ceil(WEEK - (Date.now() - state.cut) / DAY));
  const save = () => { last = pack(state); try { store.setItem(KEY, last); } catch { /* it still works until the page closes */ } };
  function load() {
    const text = read();
    if (text) try { state = unpack(text); last = text; return false; } catch { try { store.setItem(KEY + '-damaged', text); } catch { /* full */ } }
    state = plant(); save(); return true;
  }
  const isNew = load();
  const vitality = () => fade(state.v, (Date.now() - state.met) / DAY);
  const knows = id => id !== 'stranger00' && state.trees.some(t => t.some(o => o.who === id));
  function grow(parent, g, v, dir, theirs = null, who = null, tv = 1, from = '') {
    if (tree().length >= MOST) return null;
    const n = { g, v, parent, kids: [], theirs, who, from, tv, stock: null, brood: null, at: Date.now(), dir, x: parent.x, y: parent.y };
    parent.kids.push(n); tree().push(n); return n;
  }
  return {
    isNew, save,
    get nodes() { return tree(); }, get vitality() { return vitality(); }, get pending() { return state.pending; }, get ready() { return tree().length >= READY && !wait(); }, get full() { return tree().length >= MOST; },
    // Another tab may have grown the tree. True if this one had to catch up.
    sync() { const text = read(); if (!text || text === last) return false; load(); return true; },
    leaves: () => tree().filter(n => !n.kids.length),
    card: n => encodeCard(state.id, n.g, n.v),
    get name() { return state.name ?? ''; }, set name(s) { state.name = nick(s); save(); },
    // Alone, only the end of a branch can grow, and only once a day across the whole orchard.
    get rested() { return !state.grew || new Date(state.grew).toDateString() !== new Date().toDateString(); },
    brood(n) { if (n.kids.length) return null; const day = new Date().toDateString(); if (n.brood?.day !== day) { n.brood = { day, kids: litter(n.g, n.v, vitality()) }; save(); } return n.brood.kids; },
    evolve(n, dir, pick = 0) { if (n.kids.length) return null; const { g, v } = (n.brood?.kids ?? this.brood(n))[pick], kid = grow(n, g, v, dir); if (kid) { n.brood = null; state.grew = Date.now(); } save(); return kid; },
    // `sent` is for a flower that came as a link, rather than from someone standing here.
    meet(card, sent = false, from = '') { if (!card) return 'unknown'; if (card.id === state.id) return 'self'; state.pending = { ...card, sent, from: nick(from) }; save(); return 'met'; },
    leave() { state.pending = null; save(); },
    // With someone, any node can.
    branch(n, dir) { 
      const p = state.pending; if (!p) return null;
      const v = lift(vitality(), knows(p.id) ? AGAIN : NEW), kid = grow(n, mix(n.g, p.g), mixDepth(n.v, p.v, v), dir, p.g, p.id, p.v, p.from);
      if (kid) { state.pending = null; n.brood = null; state.v = v; state.met = Date.now(); }
      save(); return kid; },
    get trees() { return state.trees; }, get now() { return state.now; }, get wait() { return wait(); },
    visit(i) { if (state.trees[i]) { state.now = i; save(); } },
    // Once a week, a branch can be cut off and planted as a tree of its own, turned upright.
    cut(n, anyway = false) {
      if (!n.parent || (wait() && !anyway)) return false;
      const all = branchOf(n), gone = new Set(all), turn = UP - n.dir, C = Math.cos(turn), D = Math.sin(turn), { x, y, parent } = n;
      parent.kids.splice(parent.kids.indexOf(n), 1); state.trees[state.now] = tree().filter(o => !gone.has(o));
      for (const o of all) { const a = o.x - x, b = o.y - y; o.x = a * C - b * D; o.y = a * D + b * C; o.dir += turn; }
      n.stock = { g: parent.g, v: parent.v }; n.parent = null;
      state.trees.push(all); state.now = state.trees.length - 1; state.cut = Date.now(); save(); return true;
    },
    restart() { const { name } = state; state = { ...plant(), name }; save(); },
  };
}
