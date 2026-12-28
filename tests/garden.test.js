import test from 'node:test';
import assert from 'node:assert/strict';
import { random, starter, mutate, settle, mate, shows, encode, decode, express, folds, litter, drift, step } from '../web/garden/genes.js';
import { openGarden, KEY, KEEP, nick, encodeName, decodeName, readLink, writeLink, writeInvite, writeReply } from '../web/garden/state.js';
import { fill, madeUp, memory } from '../web/garden/sample.js';
import { aim, brood, covers, match, petals, same } from '../web/garden/rules.js';
import { at, first, graft, keep, kept, mate as pairUp, pool, prune, put } from '../web/garden/puzzle.js';
import { layout } from '../web/garden/layout.js';
import { randomId } from '../web/genome.js';
import { readFileSync } from 'node:fs';
const box = (start = {}) => { const d = { ...start }; return { d, getItem: k => d[k] ?? null, setItem: (k, v) => { d[k] = v; } }; };
const code = f => encode(f.g) + f.v.toFixed(3), pair = () => [openGarden(box()), openGarden(box())];
const grown = (size, name) => { const g = openGarden(memory()); fill(g, size); g.name = name; return g; };
// Plays one turn for whoever's turn it is. `how` can be 'graft'. Never picks a winner unless told to.
function play(g, p, { how, win = false, from = g.nodes[0] } = {}) {
  if (p.stage === 'first') { p.root = from; first(p, from); } else if (how === 'graft') graft(p, g.bag(p).find(f => !p.used.includes(encode(f.g)))); else pairUp(p, pool(p).find(n => n.i !== p.forward));
  if (p.stage === 'keep') { const i = p.kids.findIndex(k => same(k, p.target) === win); if (win && i < 0) p.kids[0] = { g: p.target.g, v: p.target.v }; keep(p, Math.max(0, i)); }
  if (p.stage === 'prune') prune(p, pool(p).find(n => !kept(p, n))); if (p.stage === 'forward') put(p, pool(p).at(-1));
  g.played(p); return g.turnLink(p);
}

test('flowers survive being written down and read back', () => {
  for (let i = 0; i < 3000; i++) { const a = random(); for (const g of [a, starter(), mutate(a), mate({ g: a, v: .5 }, { g: random(), v: .1 }).g]) { assert.deepEqual(decode(encode(g)), g); assert.ok(Object.values(g).every(v => v >= 0 && v < 1)); assert.ok(shows(g).filter(Boolean).length <= 3); } }
});
test('a flower made by two takes about half from each, sometimes with a surprise', () => {
  const N = 4000; let mine = 0, exact = 0;
  for (let i = 0; i < N; i++) { const a = { g: random(), v: .4 }, b = { g: random(), v: .6 }, k = mate(a, b), keys = Object.keys(a.g); mine += keys.filter(x => k.g[x] === a.g[x]).length / keys.length / N; if (keys.every(x => k.g[x] === a.g[x] || k.g[x] === b.g[x])) exact++; assert.ok(k.v >= 0 && k.v <= 1); assert.equal(k.v, step(k.v)); }
  assert.ok(mine > .42 && mine < .52, `mine ${mine}`); assert.ok(exact / N > .44 && exact / N < .56, `exact ${exact / N}`);
});
test('flowers unfold for a new player, and simple ones never disappear', () => {
  const early = [], late = []; for (let r = 0; r < 600; r++) { let a = openGarden(box()).nodes[0]; for (let i = 1; i <= 60; i++) { a = mate(a, a); if (i <= 2) early.push(a.v); if (i > 40) late.push(a.v); } }
  const share = (l, f) => l.filter(f).length / l.length, simple = v => v < .3, full = v => v >= .72; assert.ok(share(early, simple) > .7, 'plain at first');
  for (const f of [simple, full]) assert.ok(share(late, f) > .13 && share(late, f) < .35, `later, a balance: ${share(late, f)}`);
});
test('trees and links from the first version keep working', () => {
  const old = JSON.parse(readFileSync(new URL('./first-version.json', import.meta.url))), a = openGarden(box({ [KEY]: old.save })), was = JSON.parse(old.save); assert.equal(a.isNew, false); assert.equal(a.count, old.count);
  const x = v => { const t = Math.min(1, v / .7); return .4 + .6 * t * t * (3 - 2 * t); }, drawn = n => folds({ fold: decode(n.g).fold * x(n.v) }), but = g => encode({ ...g, fold: 0 });
  a.nodes.forEach((n, i) => { const o = was.nodes.slice(-KEEP).reverse()[i]; assert.equal(but(n.g), but(decode(o.g))); assert.equal(n.v, o.v); assert.equal(folds(n.g), drawn(o), 'it shows as many petals as before'); });
  const r = a.receive(old.reply); assert.equal(r.what, 'made'); assert.equal(r.node.mate.name, 'Ben'); assert.equal(a.nodes[0], r.node);
  const o = a.receive(old.invite); assert.equal(o.what, 'puzzle', 'an old invitation starts a puzzle'); assert.equal(o.p.them.name, 'Cy'); play(a, o.p); assert.equal(o.p.stage, 'send');
});
test('a flower that has left the tree can still grow and mate', () => {
  const s = box(), a = openGarden(s), first = a.nodes[0]; let n = first; for (let i = 0; i < KEEP + 5; i++) n = a.grow(n, 0); assert.ok(!a.nodes.includes(first));
  const kid = a.mate(first, madeUp()); assert.equal(a.nodes[0], kid); assert.equal(kid.parent, first); assert.equal(a.grow(first, 1).parent, first); assert.equal(openGarden(s).nodes[1].parent.s, 0);
});
test('complexity unfolds a flower: plain at first, more of it with every step', () => {
  for (let i = 0; i < 1000; i++) {
    const g = starter(), count = v => shows(express(g, v)).filter(x => x > .01).length; let last = 0;
    assert.equal(count(0), 1); assert.equal(folds(express(g, 0)), folds(g), 'petals never change'); assert.ok(express(g, 0).layers < .05);
    for (let v = 0; v <= 1; v += .05) { assert.ok(count(v) >= last); last = count(v); } assert.equal(last, 3);
    assert.equal(shows(express(g, 0)).indexOf(1), shows(g).indexOf(1), 'the same part leads throughout'); assert.ok(Object.values(express(g, Math.random())).every(x => x >= 0 && x <= 1));
  }
});
test('alone, complexity stays near the parent, with an occasional leap', () => {
  const N = 6000, l = [0, 0, 0]; let near = 0;
  for (let i = 0; i < N; i++) { if (Math.abs(drift(.2) - .2) <= .2001) near++; litter(random(), .5).map(k => k.v).sort((a, b) => a - b).forEach((v, k) => { l[k] += v / N; }); }
  assert.ok(near / N > .9 && near < N, `near ${near / N}`); assert.ok(l[0] < .42 && Math.abs(l[1] - .5) < .04 && l[2] > .58, `litter ${l}`);
});
test('alone there are three to choose from, and looking again keeps the same three', () => {
  for (let i = 0; i < 300; i++) { const g = random(), l = litter(g, Math.random()); assert.equal(new Set([g, ...l.map(k => k.g)].map(encode)).size, 4); }
  const s = box(), a = openGarden(s), three = a.brood(a.nodes[0]).map(code), b = openGarden(s); assert.deepEqual(b.brood(b.nodes[0]).map(code), three);
  a.nodes[0].brood.day = 'yesterday'; const fresh = a.brood(a.nodes[0]).map(code); assert.notDeepEqual(fresh, three, 'a new day brings new choices');
  a.nodes[0].brood.day = 'yesterday'; const kid = a.grow(a.nodes[0], 2); assert.equal(code(kid), fresh[2], 'you get the one you saw, even past midnight'); assert.equal(kid.mate, null); assert.equal(a.nodes[0], kid, 'newest first'); assert.equal(kid.parent.brood, null);
});
test('alone, something grows once a day, and playing does not use it up', () => {
  const s = box(), a = openGarden(s); a.mate(a.nodes[0], madeUp()); assert.equal(a.rested, true); a.grow(a.nodes[0], 0); assert.equal(a.rested, false); assert.equal(openGarden(s).rested, false);
  const D = Date, t = D.now() + 864e5; globalThis.Date = class extends D { constructor(...x) { super(...(x.length ? x : [t])); } static now() { return t; } }; try { assert.equal(openGarden(s).rested, true); } finally { globalThis.Date = D; }
});
test('two friends take turns by link, and what they grow joins both trees', () => {
  const a = grown(20, 'Amber'), b = grown(20, 'Zoë'), from = a.nodes[3], his = b.nodes[2]; let { what, p: q, fresh } = b.receive(writeLink(a.invite(from), a.name)); assert.equal(what, 'puzzle'); assert.ok(fresh); assert.equal(q.them.name, 'Amber'); assert.equal(code(at(q, 0)), code(from));
  let link = play(b, q, { from: his }), r = a.receive(writeLink(link, b.name)), p = r.p; assert.equal(r.what, 'puzzle'); assert.equal(p.them.name, 'Zoë'); const both = () => assert.deepEqual([p.tree, p.forward, p.turn, p.tries, code(p.target)], [q.tree, q.forward, q.turn, q.tries, code(q.target)]); both();
  assert.ok(a.receive(link).old, 'opening it again changes nothing'); both(); assert.equal(b.receive(link).what, 'for them'); assert.equal(grown(3).receive(link).what, 'not yours');
  link = play(a, p, { how: 'graft' }); assert.equal(p.stage, 'send', 'a graft is the whole turn'); assert.equal(at(p, p.forward).i, 3, 'and puts that flower forward'); assert.equal(p.tries, 1); assert.equal(b.receive(link).theirs, 'graft'); both();
  for (let i = 0; i < 16; i++) { const mine = i % 2; link = play(mine ? a : b, mine ? p : q, { how: i % 3 ? '' : 'graft' }); assert.ok(link.length < 90); assert.equal((mine ? b : a).receive(link).what, 'puzzle'); both(); assert.ok(pool(p).length <= 9); }
  link = play(b, q, { win: true }); const kid = b.nodes[0]; assert.equal(q.stage, 'won'); assert.ok(kid.owed); assert.equal(kid.parent, his); assert.equal(code(kid.mate), code(from)); assert.equal(b.reply(kid), link);
  r = a.receive(link); assert.equal(r.what, 'won'); assert.equal(code(r.node), code(kid)); assert.equal(r.node.parent, from); assert.equal(code(r.node.mate), code(his)); assert.equal(r.node.mate.name, 'Zoë'); assert.equal(r.node.owed, false); assert.deepEqual(a.receive(link), { what: 'again', node: r.node }); assert.equal(a.count, 21);
});
test('the shared tree keeps growing upward, however much is pruned', () => {
  let knots = 0; for (let i = 0; i < 40; i++) {
    const a = grown(20, 'A'), b = grown(20, 'B'); let q = b.receive(a.invite(a.nodes[0])).p, p = a.receive(play(b, q)).p;
    for (let t = 0; t < 24; t++) {
      const mine = !(t % 2); (mine ? b : a).receive(play(mine ? a : b, mine ? p : q, { how: t % 4 ? '' : 'graft' })); const l = layout(p.tree), on = l.filter(o => o.n.on); if (on.length < l.length) knots++;
      for (const o of l) if (o.up) assert.ok(o.y < o.up.y - 5, 'each grows above what it came from');
      on.forEach((x, j) => on.slice(j + 1).forEach(y => assert.ok(Math.hypot(x.x - y.x, x.y - y.y) > 45, 'flowers stay apart')));
    }
  } assert.ok(knots > 200, `pruned trees ${knots}`);
});
test('an invitation starts one puzzle with each friend who opens it', () => {
  const a = grown(8, 'A'), b = grown(8, 'B'), c = grown(1, 'C'), link = a.invite(a.nodes[0]); assert.equal(a.invite(a.nodes[0]), link, 'the same one all day'); assert.equal(a.receive(link).what, 'mine');
  const q = b.receive(link).p, r = c.receive(link).p; assert.equal(b.receive(link).p, q); assert.equal(b.puzzles.length, 1); const one = play(b, q), two = play(c, r); assert.equal(a.receive(one).what, 'puzzle'); assert.equal(a.receive(two).what, 'puzzle'); assert.equal(a.puzzles.length, 2);
  const next = play(a, a.puzzles[0]); assert.equal(c.receive(next).what, 'not yours', 'the turn is for the other friend'); assert.equal(b.receive(next).what, 'puzzle');
});
test('a puzzle is saved at every step, so looking away never deals a new litter', () => {
  const s = box(), a = grown(12, 'A'), b = openGarden(s); fill(b, 12); let p = b.receive(a.invite(a.nodes[0])).p; const target = code(p.target); first(p, b.nodes[1]); p.root = b.nodes[1]; b.played(p);
  const again = openGarden(s), q = again.puzzles[0]; assert.equal(q.stage, 'keep'); assert.deepEqual(q.kids.map(code), p.kids.map(code)); assert.equal(code(q.target), target); assert.equal(q.root, again.nodes[1]); keep(q, q.kids.findIndex(k => !same(k, q.target))); again.played(q); put(q, pool(q)[0]); again.played(q);
  assert.equal(a.receive(again.turnLink(q)).what, 'puzzle'); assert.equal(openGarden(s).puzzles[0].stage, 'send');
});
test('a target takes both players, never exists already, and can always be reached', () => {
  const many = {}, N = 2500; let fast = 0, helped = 0; for (let i = 0; i < N; i++) {
    const a = grown(i % 3 ? 6 : 1), b = grown([12, 4, 1, 1][i % 4]), mine = readLink(a.invite(a.nodes[i % a.count])).flowers, to = aim(mine, b.nodes), all = [...mine, ...b.nodes]; many[to.many] = (many[to.many] ?? 0) + 1;
    assert.ok(!all.some(f => same(f, to))); assert.ok(to.many === 1 || covers(all, to), 'the flowers have everything it needs'); if (!covers(mine, to) && !covers(b.nodes, to) && match(mine[0], to).some(Boolean)) helped++; if (b.nodes.some(n => covers([mine[0], n], to))) fast++;
  } assert.ok(helped / N > .98, `both needed ${helped / N}`); assert.ok(many[2] > N * .5 && many[3] > N * .1 && (many[1] ?? 0) < N * .01, JSON.stringify(many)); assert.ok(fast > N * .45, 'many can be won in one try');
  const [a, b] = pair(), twin = { g: a.nodes[0].g, v: a.nodes[0].v }; Object.assign(b.nodes[0], twin); const p = b.receive(a.invite(a.nodes[0])).p; first(p, b.nodes[0]); assert.ok(p.kids.some(k => same(k, p.target)), 'even two of the same flower can win');
});
test('offspring are all different, and the right pair usually grows the target', () => {
  let won = 0, all = 0; for (let i = 0; i < 1500; i++) { const f = madeUp(), l0 = [madeUp(), madeUp(), madeUp()], to = aim([f], l0, [1, 0, 0]), n = l0.find(n => covers([f, n], to)); if (!n) continue; const l = brood(f, n, to); assert.equal(l.length, 6); l.forEach((k, x) => { assert.ok(!same(k, f) && !same(k, n)); assert.ok(l.every((o, y) => x === y || !same(k, o))); }); all++; if (l.some(k => same(k, to))) won++; }
  assert.ok(all > 1400 && won / all > .25, `won ${won} of ${all}`);
});
test('petals match exactly up to six, and within two from seven on', () => {
  for (let x = 3; x <= 10; x++) for (let y = 3; y <= 10; y++) assert.equal(petals(x, y), x === y || (x > 6 && y > 6 && Math.abs(x - y) <= 2), `${x} and ${y}`);
  assert.equal(petals(6, 7), false); assert.equal(petals(8, 6), false); assert.equal(petals(7, 9), true); assert.equal(petals(7, 10), false);
});
test('flowers leave the tree, but live on in the families of their descendants', () => {
  const s = box(), a = openGarden(s), first = a.nodes[0]; const dead = a.mate(first, madeUp('Jo')); let n = first;
  for (let i = 0; i < KEEP + 10; i++) n = a.grow(n, 0);
  const b = openGarden(s), saved = JSON.parse(s.d[KEY]).nodes; assert.equal(b.nodes.length, KEEP); assert.ok(!b.nodes.some(o => o.s === 0));
  let o = b.nodes[0], deep = 0; while (o.parent) { o = o.parent; deep++; } assert.equal(o.s, 0); assert.equal(deep, KEEP + 10); assert.ok(!saved.some(o => o.s === dead.s), 'one with no descendants is gone for good');
});
test('flowers in a puzzle are kept, even after they leave the tree', () => {
  const s = box(), a = openGarden(s), b = grown(5, 'B'); fill(a, 5); const gone = a.nodes[0], link = a.invite(gone); let n = a.nodes[1]; for (let i = 0; i < KEEP + 5; i++) n = a.grow(n, 0);
  const more = readLink(link).flowers.slice(1).map(code), q = b.receive(link).p, again = openGarden(s), r = again.receive(play(b, q)); assert.equal(r.what, 'puzzle'); assert.equal(r.p.root.s, gone.s); assert.ok(more.every(c => again.bag(r.p).map(code).includes(c)), 'flowers the target may need can still be grafted');
});
test('saving keeps everything, and a damaged save starts over with a copy kept', () => {
  const s = box(), a = openGarden(s); fill(a, 60); a.name = ' Amber '; a.invite(a.nodes[3]); a.receive(writeLink(grown(4).invite(grown(4).nodes[0]), 'Zoë <b>')); const b = openGarden(s), all = g => g.nodes.map(n => [n.s, code(n), n.parent?.s, n.mate && code(n.mate) + n.mate.name, n.play, n.owed]);
  assert.equal(b.isNew, false); assert.deepEqual(all(b), all(a)); assert.equal(b.name, 'Amber'); assert.equal(b.puzzles[0].them.name, 'Zoë <b>'); assert.equal(b.count, 60); assert.equal(b.sync(), false);
  a.grow(a.nodes[0], 0); assert.equal(b.sync(), true); assert.equal(b.count, 61); a.restart(); assert.equal(openGarden(s).count, 1); assert.equal(openGarden(s).name, 'Amber');
  for (const bad of ['{', '{}', JSON.stringify({ ...JSON.parse(s.d[KEY]), nodes: [{ g: 'x' }] })]) { const d = box({ [KEY]: bad }), c = openGarden(d); assert.ok(c.isNew && c.count === 1); assert.equal(d.d[KEY + '-damaged'], bad); }
});
test('it still works when nothing can be saved', () => { const a = openGarden({ getItem() { throw new Error(); }, setItem() { throw new Error(); } }); a.grow(a.nodes[0], 1); assert.equal(a.nodes.length, 2); });
test('damaged links are refused, and nicknames are optional', () => {
  for (let i = 0; i < 500; i++) {
    const f = madeUp(), one = writeInvite({ ...f, id: randomId(), flowers: [f, madeUp()] }), two = writeReply({ play: f.play, id: randomId(), kid: f, mate: madeUp() });
    for (const card of [one, two]) for (const name of ['', 'Zoë <b>', '-']) { const link = writeLink(card, name); assert.match(link, /^[\w-]+$/); assert.equal(readLink(link).name, name); assert.equal(readLink(card + 'x'), null); assert.equal(readLink(card.slice(0, -4)), null); const at = 2 + i % (card.length - 2); assert.equal(readLink(card.slice(0, at) + (card[at] === 'a' ? 'b' : 'a') + card.slice(at + 1)), null); }
  }
  for (const bad of ['', 'x', 'i1', 'r1-', 'sent-f2']) assert.equal(readLink(bad), null); assert.equal(openGarden(box()).receive('nope').what, 'unknown');
});
test('nicknames travel safely', () => {
  for (const name of ['Jo', 'Zoë', '小花', 'A 🌸 b', "O'Neil-_+/="]) assert.equal(decodeName(encodeName(name)), name);
  assert.equal(nick('  a\n\u202Eb   c  '), 'ab c'); assert.equal([...nick('🌸'.repeat(50))].length, 16); assert.equal(nick(null), ''); for (const bad of ['%%%', '_w', 'a', '']) assert.equal(typeof decodeName(bad), 'string');
});
test('a family pairs your flowers with friends’, and shortens stretches alone', async () => {
  globalThis.matchMedia ??= () => ({ matches: false }); globalThis.document ??= { createElement: () => ({ getContext: () => null, addEventListener() {} }) }; const { lineage } = await import('../web/garden/view.js');
  const a = openGarden(memory()), play = n => a.mate(n, madeUp('Jo')); let n = play(a.nodes[0]); for (let i = 0; i < 8; i++) n = a.grow(n, 0); n = play(n);
  const l = lineage(n); assert.deepEqual(l.map(q => q.bead), [false, false, true, true, true, true, false, false], 'this one, its parent, four beads, the last pair’s flower and its parent'); assert.equal(l.findIndex(q => q.gap), 6, 'the skipped ones leave a gap');
  for (let i = 0; i < 12; i++) n = play(n); assert.equal(lineage(n).filter(q => q.n.mate).length, 7);
});
