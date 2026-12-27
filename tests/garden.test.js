import test from 'node:test';
import assert from 'node:assert/strict';
import { random, starter, mutate, mate, shows, encode, decode, express, folds, litter, drift, step } from '../web/garden/genes.js';
import { openGarden, KEY, KEEP, nick, encodeName, decodeName, readLink, writeLink, writeInvite, writeReply } from '../web/garden/state.js';
import { fill, madeUp, memory } from '../web/garden/sample.js';
import { randomId } from '../web/genome.js';
import { readFileSync } from 'node:fs';
const box = (start = {}) => { const d = { ...start }; return { d, getItem: k => d[k] ?? null, setItem: (k, v) => { d[k] = v; } }; };
const code = f => encode(f.g) + f.v.toFixed(3), pair = () => [openGarden(box()), openGarden(box())];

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
  assert.deepEqual(a.nodes.map(code), was.nodes.slice(-KEEP).reverse().map(n => n.g + n.v.toFixed(3))); const r = a.receive(old.reply); assert.equal(r.what, 'made'); assert.equal(r.node.mate.name, 'Ben'); assert.equal(a.nodes[0], r.node);
  assert.equal(a.receive(old.invite).what, 'invited'); assert.equal(a.guest.name, 'Cy'); assert.ok(a.mate(a.nodes[0]).owed);
});
test('a flower that has left the tree can still grow and mate', () => {
  const s = box(), a = openGarden(s), first = a.nodes[0]; let n = first; for (let i = 0; i < KEEP + 5; i++) n = a.grow(n, 0); assert.ok(!a.nodes.includes(first));
  a.meet(madeUp()); const kid = a.mate(first); assert.equal(a.nodes[0], kid); assert.equal(kid.parent, first); assert.equal(a.grow(first, 1).parent, first); assert.equal(openGarden(s).nodes[1].parent.s, 0);
});
test('complexity unfolds a flower: plain at first, more of it with every step', () => {
  for (let i = 0; i < 1000; i++) {
    const g = starter(), count = v => shows(express(g, v)).filter(x => x > .01).length; let last = 0;
    assert.equal(count(0), 1); assert.ok(folds(express(g, 0)) <= 6); assert.ok(express(g, 0).layers < .05);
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
  const s = box(), a = openGarden(s); a.meet(madeUp()); a.mate(a.nodes[0]); assert.equal(a.rested, true); a.grow(a.nodes[0], 0); assert.equal(a.rested, false); assert.equal(openGarden(s).rested, false);
  const D = Date, t = D.now() + 864e5; globalThis.Date = class extends D { constructor(...x) { super(...(x.length ? x : [t])); } static now() { return t; } }; try { assert.equal(openGarden(s).rested, true); } finally { globalThis.Date = D; }
});
test('two links put the same flower on both trees, each with its own family', () => {
  const [a, b] = pair(); a.name = 'Amber'; b.name = 'Zoë'; const from = a.nodes[0], his = b.nodes[0];
  assert.equal(b.receive(writeLink(a.invite(from), a.name)).what, 'invited'); assert.equal(b.guest.name, 'Amber'); assert.equal(code(b.guest), code(from));
  const kid = b.mate(his); assert.equal(b.guest, null); assert.equal(kid.owed, true); assert.equal(kid.parent, his); assert.equal(code(kid.mate), code(from));
  const back = writeLink(b.reply(kid), b.name), r = a.receive(back); b.told(kid); assert.equal(kid.owed, false);
  assert.equal(r.what, 'made'); assert.equal(code(r.node), code(kid), 'the same flower'); assert.equal(r.node.parent, from); assert.equal(code(r.node.mate), code(his)); assert.equal(r.node.mate.name, 'Zoë'); assert.equal(r.node.owed, false); assert.equal(a.nodes[0], r.node);
  assert.deepEqual(a.receive(back), { what: 'again', node: r.node }, 'a reply only counts once'); assert.equal(a.count, 2);
});
test('an invitation works once for each friend, and for many friends', () => {
  const [a, b] = pair(), c = openGarden(box()), link = a.invite(a.nodes[0]); assert.equal(a.invite(a.nodes[0]), link, 'the same one all day');
  b.receive(link); const kid = b.mate(b.nodes[0]); assert.deepEqual(b.receive(link), { what: 'again', node: kid }, 'opening it again finds what you made'); assert.equal(b.guest, null);
  c.receive(link); const other = c.mate(c.nodes[0]); assert.equal(a.receive(b.reply(kid)).what, 'made'); assert.equal(a.receive(c.reply(other)).what, 'made'); assert.equal(a.count, 3);
  assert.equal(a.receive(link).what, 'mine'); assert.equal(b.receive(b.reply(kid)).what, 'my reply'); assert.equal(c.receive(b.reply(kid)).what, 'not yours'); assert.equal(c.count, 2);
});
test('flowers leave the tree, but live on in the families of their descendants', () => {
  const s = box(), a = openGarden(s), first = a.nodes[0]; a.meet(madeUp('Jo')); const dead = a.mate(first); let n = first;
  for (let i = 0; i < KEEP + 10; i++) n = a.grow(n, 0);
  const b = openGarden(s), saved = JSON.parse(s.d[KEY]).nodes; assert.equal(b.nodes.length, KEEP); assert.ok(!b.nodes.some(o => o.s === 0));
  let o = b.nodes[0], deep = 0; while (o.parent) { o = o.parent; deep++; } assert.equal(o.s, 0); assert.equal(deep, KEEP + 10); assert.ok(!saved.some(o => o.s === dead.s), 'one with no descendants is gone for good');
});
test('a flower you sent is kept until its reply can come', () => {
  const s = box(), a = openGarden(s), b = openGarden(box()); a.meet(madeUp()); const gone = a.mate(a.nodes[0]), link = a.invite(gone); let n = gone.parent; for (let i = 0; i < KEEP + 5; i++) n = a.grow(n, 0);
  b.receive(link); const again = openGarden(s), r = again.receive(b.reply(b.mate(b.nodes[0]))); assert.equal(r.what, 'made'); assert.equal(r.node.parent.s, gone.s);
});
test('saving keeps everything, and a damaged save starts over with a copy kept', () => {
  const s = box(), a = openGarden(s); fill(a, 60); a.name = ' Amber '; a.invite(a.nodes[3]); a.meet(madeUp('Zoë <b>')); const b = openGarden(s), all = g => g.nodes.map(n => [n.s, code(n), n.parent?.s, n.mate && code(n.mate) + n.mate.name, n.play, n.owed]);
  assert.equal(b.isNew, false); assert.deepEqual(all(b), all(a)); assert.equal(b.name, 'Amber'); assert.equal(b.guest.name, 'Zoë <b>'); assert.equal(b.count, 60); assert.equal(b.sync(), false);
  a.grow(a.nodes[0], 0); assert.equal(b.sync(), true); assert.equal(b.count, 61); a.restart(); assert.equal(openGarden(s).count, 1); assert.equal(openGarden(s).name, 'Amber');
  for (const bad of ['{', '{}', JSON.stringify({ ...JSON.parse(s.d[KEY]), nodes: [{ g: 'x' }] })]) { const d = box({ [KEY]: bad }), c = openGarden(d); assert.ok(c.isNew && c.count === 1); assert.equal(d.d[KEY + '-damaged'], bad); }
});
test('it still works when nothing can be saved', () => { const a = openGarden({ getItem() { throw new Error(); }, setItem() { throw new Error(); } }); a.grow(a.nodes[0], 1); assert.equal(a.nodes.length, 2); });
test('damaged links are refused, and nicknames are optional', () => {
  for (let i = 0; i < 500; i++) {
    const f = madeUp(), one = writeInvite(f), two = writeReply({ play: f.play, id: randomId(), kid: f, mate: madeUp() });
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
  const a = openGarden(memory()), play = n => { a.meet(madeUp('Jo')); return a.mate(n); }; let n = play(a.nodes[0]); for (let i = 0; i < 8; i++) n = a.grow(n, 0); n = play(n);
  const l = lineage(n); assert.deepEqual(l.map(q => q.bead), [false, false, true, true, true, true, false, false], 'this one, its parent, four beads, the last pair’s flower and its parent'); assert.equal(l.findIndex(q => q.gap), 6, 'the skipped ones leave a gap');
  for (let i = 0; i < 12; i++) n = play(n); assert.equal(lineage(n).filter(q => q.n.mate).length, 7);
});
