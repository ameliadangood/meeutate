// One puzzle between two friends: a small tree they share, and the turns that grow it. No drawing or saving here.
// A turn is either a graft or a mating, never both. Grafting puts that flower forward. Mating answers the flower that was put
// forward with another on the tree, keeps one of six, and puts one forward. Only the first turn does both, since there's nothing else to mate.
// { play, me, them, target, tree, next, forward, turn, tries, stage, kids, draft, link, used, bag, root, start }
// tree: { i, g, v, up, on }, where `up` is the flower it grows from. stage: first, mate, keep, prune, forward, send, sent or won.
import { encode } from './genes.js';
import { brood, covers, match, same } from './rules.js';
export const FULL = 9;
const plain = ({ g, v }) => ({ g, v });
export const at = (p, i) => p.tree.find(n => n.i === i), pool = p => p.tree.filter(n => n.on), complete = p => covers(pool(p), p.target);
export const myTurn = p => ['first', 'mate', 'keep', 'prune', 'forward'].includes(p.stage);
function plant(p, f, up) { const n = { i: p.next++, ...plain(f), up, on: true }; p.tree.push(n); return n; }
// Where a new flower grows: the lowest of these that has room, so the tree branches out and the flowers stay big. Both phones have to choose the same.
const deep = (p, n) => (n.up === null ? 0 : 1 + deep(p, at(p, n.up)));
function spot(p, l, room = 3) { const score = n => { const kids = p.tree.filter(k => k.up === n.i).length; return (kids < room ? 0 : 100) + deep(p, n) * 10 + kids; }; return l.reduce((a, b) => (score(b) < score(a) ? b : a)).i; }
const plantGraft = (p, f) => plant(p, f, spot(p, p.tree, 2)), plantKid = (p, f, m) => plant(p, f, spot(p, [at(p, p.forward), at(p, m)]));
// A pruned flower leaves a knot if more than one still grows from it.
function snip(p, n) {
  n.on = false; const kids = o => p.tree.filter(k => k.up === o.i), drop = o => { p.tree = p.tree.filter(k => k !== o); };
  for (let o = n; o && !o.on && !kids(o).length;) { const up = at(p, o.up); drop(o); o = up; }
  for (const o of [...p.tree]) if (!o.on && kids(o).length === 1) { kids(o)[0].up = o.up; drop(o); }
}

const begin = (o, sent) => { const p = { next: 0, tree: [], forward: 0, turn: 0, tries: 0, kids: null, draft: null, link: null, used: [], ...o }; plant(p, sent, null); return p; };
// The invited friend's side, when they open the invitation.
export const invited = o => begin({ me: 1, stage: 'first', ...o }, o.start);

// ---- Playing your turn. Each returns nothing, and changes the stage.
export function first(p, f) { p.used.push(encode(f.g)); const n = plant(p, f, 0); p.draft = { kind: 'first', mate: n.i, graft: plain(f) }; breed(p, n); }
export function mate(p, n) { p.draft = { kind: 'mate', mate: n.i }; breed(p, n); }
function breed(p, n) { p.tries++; p.kids = brood(at(p, p.forward), n, p.target); if (p.target.many === 1 && !p.kids.some(k => same(k, p.target))) p.kids[Math.floor(Math.random() * p.kids.length)] = plain(p.target); p.stage = 'keep'; }
export function graft(p, f) { p.used.push(encode(f.g)); p.forward = plantGraft(p, f).i; p.draft = { kind: 'graft', graft: plain(f) }; crowded(p); }
export function keep(p, k) { const kid = p.kids[k]; plantKid(p, kid, p.draft.mate); p.kids = null; p.draft.kid = plain(kid); if (same(kid, p.target)) { p.draft.won = true; end(p); p.stage = 'won'; } else crowded(p); }
const crowded = p => { if (pool(p).length > FULL) p.stage = 'prune'; else if (p.draft.kind === 'graft') end(p); else p.stage = 'forward'; };
// Why a flower can't be pruned: it's the newest, or the only one left with something the target needs.
export function kept(p, n) { const l = pool(p), rest = l.filter(o => o !== n).map(o => match(o, p.target)); return n.i === p.next - 1 ? 'new' : match(n, p.target).some((x, i) => x && !rest.some(h => h[i])) ? 'needed' : null; }
export function prune(p, n) { snip(p, n); p.draft.pruned = n.i; crowded(p); }
export function put(p, n) { p.forward = n.i; p.draft.forward = n.i; end(p); }
function end(p) { p.turn++; p.stage = 'send'; }

// ---- A friend's turn, from their link. False if it doesn't fit.
export function follow(p, t) {
  const sound = i => at(p, i)?.on;
  if (t.kind === 'graft') { p.forward = plantGraft(p, t.graft).i; }
  else { const m = t.kind === 'first' ? plant(p, t.graft, 0).i : t.mate; if (!sound(m)) return false; plantKid(p, t.kid, m); p.tries++; }
  if (t.pruned != null) { if (!sound(t.pruned)) return false; snip(p, at(p, t.pruned)); }
  if (t.kind !== 'graft' && !t.won) { if (!sound(t.forward)) return false; p.forward = t.forward; }
  p.turn++; p.draft = p.link = null; p.stage = t.won ? 'won' : 'mate'; return true;
}
// The inviter's side starts with their friend's first turn.
export function answered(o, sent, t) { const p = begin({ me: 0, stage: 'sent', ...o, target: t.target, start: t.graft, used: [encode(sent.g)] }, sent); return follow(p, t) && p; }
