// What a phone remembers about its tree, and the rules for growing it. No drawing here.
import { randomId, isId } from '../genome.js';
import { starter, encode, decode, litter, mate, settle } from './genes.js';
import { aim, any } from './rules.js';
import { answered, follow, invited, myTurn } from './puzzle.js';
export const KEY = 'meeutate-garden-3', KEEP = 24; // how many flowers a tree holds. Fewer fit on a small screen
const EXTRA = 3, PUZZLES = 30; // other flowers that go with an invitation, and how many puzzles are remembered

// ---- Links. Playing takes two. Each phone remembers the puzzle, so a link only carries what's new.
// invitation: i2, play, sender, the flower sent, up to three more from their tree so the target can use them, check.
// turn: p1, play, sender, the start of the receiver's ID, turn number, kind, whether it won, what they did, check.
// flower: r2, play, sender, offspring, the sender's flower, check. Only for flowers made before puzzles.
// i1 and r1 are the same as before, from when flowers showed fewer petals until they unfolded.
function check(text) { let h = 2166136261; for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0; return h.toString(36).padStart(7, '0'); }
const FLOWER = 35, HEAD = 22, TO = 4, writeFlower = f => encode(f.g) + Math.round(f.v * 35).toString(36);
function readFlower(text, old) { const g = decode(text.slice(0, -1)), v = parseInt(text.slice(-1), 36) / 35; return text.length === FLOWER && g && v >= 0 ? { g: old ? settle({ g, v }) : g, v } : null; }
const seal = body => body + check(body), two = n => (n ?? 1295).toString(36).padStart(2, '0'), KINDS = { f: 'first', m: 'mate', g: 'graft' };
export const writeInvite = ({ play, id, flowers }) => seal('i2' + play + id + flowers.map(writeFlower).join(''));
export const writeReply = ({ play, id, kid, mate }) => seal('r2' + play + id + writeFlower(kid) + writeFlower(mate));
export function writeTurn({ play, id, to, turn, draft: d, target }) {
  const did = d.kind === 'graft' ? writeFlower(d.graft) : (d.kind === 'first' ? writeFlower(target) + target.many + writeFlower(d.graft) : two(d.mate)) + writeFlower(d.kid) + two(d.forward);
  return seal('p1' + play + id + to.slice(0, TO) + two(turn) + d.kind[0] + (d.won ? 1 : 0) + did + two(d.pruned));
}
function readTurn(text) {
  const kind = KINDS[text[TO + 2]], won = text[TO + 3] === '1', out = { to: text.slice(0, TO), turn: parseInt(text.slice(TO, TO + 2), 36), kind, won }; let rest = text.slice(TO + 4), fine = !!kind;
  const take = n => { const x = rest.slice(0, n); rest = rest.slice(n); return x; }, flower = () => { const f = readFlower(take(FLOWER)); fine &&= !!f; return f; }, index = () => { const n = parseInt(take(2), 36); return n === 1295 ? null : n; };
  if (kind === 'graft') out.graft = flower();
  else { if (kind === 'first') { const target = flower(), many = Number(take(1)); out.target = { ...target, many }; out.graft = flower(); } else out.mate = index(); out.kid = flower(); out.forward = index(); }
  out.pruned = index(); return fine && !rest && out.turn > 0 ? out : null;
}
// Nicknames follow the flower. They're optional, and whatever arrives is only ever shown as plain text.
export const nick = s => (typeof s === 'string' ? [...s.replace(/\p{C}/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 16).join('').trim() : '');
export const encodeName = s => btoa(String.fromCharCode(...new TextEncoder().encode(nick(s)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
export function decodeName(s) { try { return nick(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))); } catch { return ''; } }
export const writeLink = (card, name) => card + (nick(name) ? '-' + encodeName(name) : '');
// IDs can have dashes in them, and nothing after them does until the nickname.
export function readLink(text) {
  const cut = text.indexOf('-', HEAD + (text[0] === 'p' ? TO : 0)), card = cut < 0 ? text : text.slice(0, cut), name = cut < 0 ? '' : decodeName(text.slice(cut + 1)), body = card.slice(0, -7), rest = body.slice(HEAD), kind = { i: 'invite', p: 'turn', r: 'reply' }[card[0]], old = card[1] === '1';
  if (!kind || !(kind === 'turn' ? old : old || card[1] === '2') || seal(body) !== card) return null;
  const play = body.slice(2, 12), id = body.slice(12, HEAD); if (!isId(play) || !isId(id)) return null;
  if (kind === 'turn') { const did = readTurn(rest); return did && { play, id, name, ...did, kind, did: did.kind }; }
  const all = []; for (let i = 0; i < rest.length; i += FLOWER) all.push(readFlower(rest.slice(i, i + FLOWER), old));
  if (!all.length || all.some(f => !f) || (kind === 'reply' ? all.length !== 2 : all.length > (old ? 1 : 1 + EXTRA))) return null;
  return kind === 'invite' ? { kind, play, id, flowers: all, name } : { kind, play, id, kid: all[0], mate: all[1], name };
}

// ---- The tree. Each node is { s, g, v, parent, mate, play, owed, brood, at }, oldest first.
// `parent` is yours, and `mate` is the friend's flower { g, v, id, name }, or null if it grew alone. Flowers in `nodes` that have
// left the tree are kept only while something still on it descends from them.
// `owed` means a friend is still waiting for this one. `brood` is that day's three choices, { day, kids }, so looking again doesn't change them.
// `puzzles` are described in puzzle.js. `petals` is 2 once every flower has a steady number of petals.
const today = () => new Date().toDateString(), unit = v => Number.isFinite(v) && v >= 0 && v <= 1;
const plant = () => ({ id: randomId(), nodes: [{ s: 0, g: starter(), v: 4 / 35, parent: null, mate: null, play: null, owed: false, brood: null, at: Date.now() }], count: 1, grew: 0, sent: [], done: [], puzzles: [], petals: 2 });
const packFlower = f => f && { ...f, g: encode(f.g) };
const packPuzzle = p => ({ ...p, target: packFlower(p.target), start: packFlower(p.start), tree: p.tree.map(packFlower), bag: p.bag.map(packFlower), kids: p.kids?.map(packFlower) ?? null, root: p.root.s, draft: p.draft && { ...p.draft, graft: packFlower(p.draft.graft), kid: packFlower(p.draft.kid) } });
const pack = s => JSON.stringify({ ...s, sent: s.sent.map(x => ({ ...x, n: x.n.s, more: x.more.map(packFlower) })), puzzles: s.puzzles.map(packPuzzle), nodes: s.nodes.map(n => ({ ...n, g: encode(n.g), parent: n.parent?.s ?? null, mate: packFlower(n.mate), brood: n.brood && { day: n.brood.day, kids: n.brood.kids.map(packFlower) } })) });
function unpackFlower(f, old) { const g = decode(f?.g); if (!g || !unit(f.v)) throw new Error('bad flower'); return { ...f, g: old ? settle({ g, v: f.v }) : g }; }
function unpackPuzzle(p, root) {
  if (!root) return null; const f = x => unpackFlower(x), maybe = x => x && f(x);
  return { ...p, root, them: { id: p.them.id, name: nick(p.them.name) }, target: f(p.target), start: f(p.start), tree: p.tree.map(f), bag: p.bag.map(f), kids: p.kids && p.kids.map(f), draft: p.draft && { ...p.draft, graft: maybe(p.draft.graft), kid: maybe(p.draft.kid) } };
}
function unpack(text) {
  const raw = JSON.parse(text), at = new Map(), old = raw.petals !== 2; if (!isId(raw.id) || !raw.nodes?.length) throw new Error('not a garden');
  const nodes = raw.nodes.map(r => {
    const n = { ...unpackFlower(r, old), mate: r.mate && { ...unpackFlower(r.mate, old), name: nick(r.mate.name) }, parent: r.parent === null ? null : at.get(r.parent), brood: r.brood && { day: r.brood.day, kids: r.brood.kids.map(k => unpackFlower(k, old)) } };
    if (!Number.isInteger(n.s) || n.parent === undefined) throw new Error('bad node'); at.set(n.s, n); return n;
  });
  const sent = raw.sent.map(x => ({ ...x, n: at.get(x.n), more: (x.more ?? []).map(f => unpackFlower(f)) })).filter(x => x.n);
  return { id: raw.id, ...(raw.name && { name: nick(raw.name) }), nodes, count: raw.count, grew: raw.grew, sent, done: raw.done, puzzles: (raw.puzzles ?? []).map(p => unpackPuzzle(p, at.get(p.root))).filter(Boolean), petals: 2 };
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
  // Forget flowers that have left the tree and have no descendants on it. One you've sent out or started a puzzle with is kept, for when it's won.
  function prune() {
    const keep = new Set(); for (let n of [...state.nodes.slice(-KEEP), ...state.sent.map(x => x.n), ...state.puzzles.map(p => p.root)]) for (; n && !keep.has(n); n = n.parent) keep.add(n);
    state.nodes = state.nodes.filter(n => keep.has(n));
  }
  function add(parent, { g, v }, mate = null, play = null, owed = false) {
    const n = { s: state.count++, g, v, parent, mate, play, owed, brood: null, at: Date.now() };
    state.nodes.push(n); prune(); save(); return n;
  }
  // Finished puzzles make way first, then the oldest.
  const remember = p => { const l = [...state.puzzles, p]; while (l.length > PUZZLES) l.splice(Math.max(0, l.findIndex(o => o.stage === 'won')), 1); state.puzzles = l; };
  const finish = key => { state.done = [...state.done, key].slice(-300); };
  return {
    isNew, save,
    get nodes() { return tree(); }, get count() { return state.count; },
    get puzzles() { return state.puzzles; },
    get name() { return state.name ?? ''; }, set name(s) { state.name = nick(s); save(); },
    // Another tab may have grown the tree. True if this one had to catch up.
    sync() { const text = read(); if (!text || text === last) return false; load(); return true; },
    // Alone, something can grow once a day, from any flower on the tree or in a family. The same goes for mating.
    get rested() { return !state.grew || new Date(state.grew).toDateString() !== today(); },
    brood(n) { if (n.brood?.day !== today()) { n.brood = { day: today(), kids: litter(n.g, n.v) }; save(); } return n.brood.kids; },
    grow(n, pick) { const kid = (n.brood?.kids ?? this.brood(n))[pick]; n.brood = null; state.grew = Date.now(); return add(n, kid); },
    // An invitation is good for as many friends as open it, but only once each. The same flower gets a new one each day.
    invite(n) {
      let x = state.sent.find(x => x.n === n && x.day === today() && x.more.length);
      if (!x) { const more = tree().filter(o => o !== n).map(o => [Math.random(), o]).sort((a, b) => a[0] - b[0]).slice(0, EXTRA).map(([, { g, v }]) => ({ g, v })); x = state.sent.find(x => x.n === n && x.day === today() && !more.length) ?? { play: randomId(), n, day: today(), more }; if (!state.sent.includes(x)) { state.sent = [...state.sent, x].slice(-60); save(); } }
      return writeInvite({ play: x.play, id: state.id, flowers: [n, ...x.more] });
    },
    // A flower you made that a friend is waiting for goes back as the last turn of its puzzle.
    reply(n) { const p = this.puzzleOf(n); return p ? this.turnLink(p) : writeReply({ play: n.play, id: state.id, kid: n, mate: n.parent }); },
    told(n) { n.owed = false; save(); },
    // A friend's flower and yours, mixed right away. Only for made-up trees.
    mate: (n, { g, v, id, name, play }) => add(n, mate(n, { g, v }), { g, v, id, name: nick(name) }, play),

    // ---- Puzzles
    puzzleOf: n => state.puzzles.find(p => p.play === n.play && p.them.id === n.mate?.id),
    turnLink: p => writeTurn({ ...p, id: state.id, to: p.them.id }),
    // Your own flowers, to bring into a puzzle: the tree now, then any that have left it since the puzzle started.
    bag(p) { const now = tree(), have = new Set(now.map(n => encode(n.g))); return [...now, ...p.bag.filter(f => !have.has(encode(f.g)))]; },
    // Call after each step of a turn. When it wins, the flower joins your tree, as the offspring of the two that started the puzzle.
    played(p) { let node = null; if (p.stage === 'won') node = this.won(p, p.draft.kid, true); save(); return node; },
    won(p, kid, owed) { finish(p.play + p.them.id); p.bag = []; return add(p.root, kid, { g: p.start.g, v: p.start.v, ...p.them }, p.play, owed); },
    // Opens a link. Says what happened, with the flower or the puzzle it's about.
    receive(text) {
      const r = readLink(text); if (!r) return { what: 'unknown' };
      const key = r.play + r.id, node = state.nodes.find(n => n.play === r.play && n.mate?.id === r.id), them = { id: r.id, name: nick(r.name) };
      if (r.id === state.id) return { what: r.kind === 'invite' ? 'mine' : 'for them' };
      if (r.kind === 'turn' && !state.id.startsWith(r.to)) return { what: 'not yours' };
      let p = state.puzzles.find(p => p.play === r.play && p.them.id === r.id); if (p && them.name) p.them.name = them.name;
      if (state.done.includes(key)) return { what: 'again', node };
      if (r.kind === 'invite') {
        if (p) return { what: 'puzzle', p }; const mine = tree();
        p = invited({ play: r.play, them, start: r.flowers[0], target: aim(r.flowers, mine), bag: mine.map(({ g, v }) => ({ g, v })), root: mine[0] }); remember(p); save(); return { what: 'puzzle', p, fresh: true };
      }
      const x = state.sent.find(x => x.play === r.play);
      if (r.kind === 'reply') { if (!x) return { what: 'not yours' }; finish(key); return { what: 'made', node: add(x.n, r.kid, { ...r.mate, ...them }, r.play) }; }
      const t = { ...r, kind: r.did };
      if (p) { if (r.turn <= p.turn) return { what: 'puzzle', p, old: true }; if (myTurn(p) || r.turn !== p.turn + 1) return { what: 'unknown' }; const copy = structuredClone(p.tree), was = { ...p, tree: copy }; if (!follow(p, t)) { Object.assign(p, was); return { what: 'unknown' }; } }
      else { if (!x || r.did !== 'first') return { what: 'not yours' }; p = answered({ play: r.play, them, bag: x.more, root: x.n }, x.n, t); if (!p) return { what: 'unknown' }; remember(p); }
      const made = t.won ? this.won(p, t.kid, false) : null; save(); return made ? { what: 'won', p, node: made } : { what: 'puzzle', p, theirs: r.did };
    },
    restart() { const { name } = state; state = { ...plant(), ...(name && { name }) }; save(); },
  };
}
