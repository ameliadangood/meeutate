import test from 'node:test';
import assert from 'node:assert/strict';
import { random, starter, mutate, mix, shows, encode, decode, express, folds, litter, drift, mixDepth, PARTS, CROSS } from '../web/garden/genes.js';
import { openGarden, encodeCard, decodeCard, fade, branchOf, KEY, OLD, MOST, nick, encodeName, decodeName, readLink, writeLink } from '../web/garden/state.js';
const box = (start = {}) => { const d = { ...start }; return { d, getItem: k => d[k] ?? null, setItem: (k, v) => { d[k] = v; } }; };

test('flowers survive being written down and read back', () => {
  for (let i = 0; i < 3000; i++) { const a = random(), b = random(); for (const g of [a, starter(), mutate(a), mix(a, b)]) { assert.deepEqual(decode(encode(g)), g); assert.ok(Object.values(g).every(v => v >= 0 && v < 1)); assert.ok(shows(g).filter(Boolean).length <= 3); } }
});
test('a graft swaps each gene with a small chance, and always at least one', () => {
  let swapped = 0; const N = 5000, big = { any: 0 };
  for (let i = 0; i < N; i++) { const a = random(), b = random(), g = mix(a, b), keys = Object.keys(a), n = keys.filter(k => g[k] !== a[k]); assert.ok(n.length >= 1); for (const k of n) assert.equal(g[k], b[k]); swapped += n.length / keys.length; if (g.hue === b.hue) big.any++; }
  assert.ok(swapped / N > .12 && swapped / N < .19, `about ${CROSS}: ${swapped / N}`); assert.ok(big.any > N * .1 && big.any < N * .22, 'even the main color can cross');
});
test('vitality unfolds a flower: plain at first, more of it with every step', () => {
  for (let i = 0; i < 1000; i++) {
    const g = starter(), count = v => shows(express(g, v)).filter(x => x > .01).length; let last = 0;
    assert.equal(count(0), 1); assert.ok(folds(express(g, 0)) <= 6); assert.ok(express(g, 0).layers < .05);
    for (let v = 0; v <= 1; v += .05) { assert.ok(count(v) >= last); last = count(v); } assert.equal(last, 3);
    assert.equal(shows(express(g, 0)).indexOf(1), shows(g).indexOf(1), 'the same part leads throughout');
    assert.ok(Object.values(express(g, Math.random())).every(x => x >= 0 && x <= 1));
  }
});
test('complexity is passed down, near the parent, with an occasional leap', () => {
  const N = 6000; let near = 0, crossed = 0; const l = [0, 0, 0];
  for (let i = 0; i < N; i++) { if (Math.abs(drift(.2, .9) - .2) <= .2001) near++; if (mixDepth(.2, .8, .9) === .8) crossed++; litter(random(), .5, .9).map(k => k.v).sort((a, b) => a - b).forEach((v, k) => { l[k] += v / N; }); }
  assert.ok(near / N > .9 && near < N, `near ${near / N}`); assert.ok(Math.abs(crossed / N - CROSS) < .03, `crossed ${crossed / N}`); assert.ok(l[0] < .42 && Math.abs(l[1] - .5) < .04 && l[2] > .58, `litter ${l}`);
  assert.equal(drift(0, 0), 0); assert.ok(drift(.9, .3) <= .3); assert.ok(mixDepth(.1, 1, .3) <= .3);
});
test('meeting raises vitality, someone new the most, and quiet weeks lower it', () => {
  const s = box(), a = openGarden(s), meet = id => { a.meet({ id, g: random(), v: .5 }); a.branch(a.nodes[0], 0); return a.vitality; };
  assert.equal(a.vitality, 0); a.evolve(a.nodes[0], 0); assert.equal(a.vitality, 0, 'not from evolving alone');
  const one = meet('abcdefghij'), two = meet('abcdefghij'), three = meet('klmnopqrst'); assert.ok(one > .2 && two > one && three - two > two - one && three < 1);
  assert.ok(Math.abs(openGarden(s).vitality - three) < .001); assert.equal(openGarden(s).nodes.at(-1).tv, .5);
  const first = a.nodes[0], kid = a.nodes[2]; assert.equal(first.v, 0, 'old flowers stay as they were'); assert.ok(kid.v <= one && a.nodes.at(-1).v <= three, 'vitality is the most a new flower can be');
  assert.equal(decodeCard(a.card(first)).v, 0, 'others see the flower as it is'); assert.ok(a.evolve(a.nodes.at(-1), 0).v <= a.vitality);
  assert.deepEqual(openGarden(s).nodes.map(n => n.v.toFixed(3)), a.nodes.map(n => n.v.toFixed(3)));
  assert.equal(fade(.8, 2), .8); assert.ok(Math.abs(fade(.8, 24) - .4) < .001);
  const old = JSON.parse(s.d[KEY]); old.nodes = old.trees[0]; delete old.trees; delete old.v; delete old.met; for (const n of old.nodes) delete n.v; const was = box({ [OLD]: JSON.stringify(old) }), up = openGarden(was); assert.ok(!up.isNew && up.vitality > .4 && up.nodes.length === old.nodes.length, 'older gardens carry over');
  up.evolve(up.leaves()[0], 0); assert.equal(was.d[OLD], JSON.stringify(old), 'and the old copy is left alone'); assert.equal(openGarden(was).nodes.length, old.nodes.length + 1);
});
test('alone there are three to choose from, and looking again keeps the same three', () => {
  for (let i = 0; i < 300; i++) { const g = random(), l = litter(g, Math.random(), i / 300); assert.equal(new Set([g, ...l.map(k => k.g)].map(encode)).size, 4); assert.ok(l.every(k => k.v >= 0 && k.v <= i / 300)); }
  const s = box(), a = openGarden(s), codes = l => l.map(k => encode(k.g) + k.v.toFixed(3)), three = codes(a.brood(a.nodes[0])); assert.deepEqual(codes(openGarden(s).brood(openGarden(s).nodes[0])), three);
  a.nodes[0].brood.day = 'yesterday'; const fresh = codes(a.brood(a.nodes[0])); assert.notDeepEqual(fresh, three, 'a new day brings new choices');
  a.nodes[0].brood.day = 'yesterday'; assert.deepEqual(codes([a.evolve(a.nodes[0], 0, 2)]), [fresh[2]], 'you get the one you saw, even past midnight'); assert.equal(a.nodes[0].brood, null); assert.equal(a.brood(a.nodes[0]), null);
});
test('a flower in hand survives a reload, even one saved while the old question was up', () => {
  const s = box(), a = openGarden(s), g = random(); a.meet({ id: 'abcdefghij', g, v: 1 }, true); assert.equal(openGarden(s).pending.sent, true);
  const raw = JSON.parse(s.getItem('meeutate-garden-2')); raw.pending = { ...raw.pending, on: 0, k: encode(random()), at: 1, q: 3 }; s.setItem('meeutate-garden-2', JSON.stringify(raw));
  const b = openGarden(s); assert.equal(encode(b.pending.g), encode(g)); assert.ok(b.branch(b.nodes[0], 0)); assert.equal(b.pending, null);
});
test('a tree of 50 hints that it is ready, but only when a cutting is allowed', () => {
  const a = openGarden(box()); while (a.nodes.length < 49) a.evolve(a.leaves()[0], 0); assert.equal(a.ready, false); a.evolve(a.leaves()[0], 0); assert.equal(a.ready, true); assert.ok(a.evolve(a.leaves()[0], 0), 'it can keep growing');
  a.cut(a.nodes[50]); a.visit(0); assert.equal(a.nodes.length, 50); assert.equal(a.ready, false);
});
test('alone, something grows once a day, across the whole orchard', () => {
  const real = Date.now, s = box(), a = openGarden(s); try {
    assert.equal(a.rested, true); a.evolve(a.nodes[0], 0); assert.equal(a.rested, false); assert.equal(openGarden(s).rested, false);
    a.meet({ id: 'abcdefghij', g: random(), v: 1 }); a.branch(a.nodes[0], 0); const t = real(); Date.now = () => t + 864e5; const D = Date; globalThis.Date = class extends D { constructor(...x) { super(...(x.length ? x : [t + 864e5])); } static now() { return t + 864e5; } };
    try { assert.equal(openGarden(s).rested, true); } finally { globalThis.Date = D; }
  } finally { Date.now = real; }
});
test('links open again, with or without a nickname, and damaged ones do not', () => {
  for (let i = 0; i < 500; i++) {
    const a = openGarden(box()), card = a.card(a.nodes[0]);
    for (const name of ['', 'Zoë <b>', '-']) { const r = readLink(writeLink(card, name)); assert.ok(r.card, card); assert.equal(encode(r.card.g), encode(a.nodes[0].g)); assert.equal(r.from, name); assert.equal(r.sent, true); }
    const old = readLink(card); assert.ok(old.card); assert.equal(old.sent, false); for (const bad of [writeLink(card, '').slice(0, -4), 'sent-' + card + 'x', 'sent-', 'x']) assert.equal(readLink(bad).card, null);
  }
});
test('nicknames travel safely in links, and are kept with the graft', () => {
  for (const name of ['Jo', 'Zoë', '小花', 'A 🌸 b', "O'Neil-_+/="]) { assert.match(encodeName(name), /^[\w-]+$/); assert.equal(decodeName(encodeName(name)), name); }
  assert.equal(nick('  a\n\u202Eb   c  '), 'ab c'); assert.equal([...nick('🌸'.repeat(50))].length, 16); assert.equal(nick(null), ''); for (const bad of ['%%%', '_w', 'a', '']) assert.equal(typeof decodeName(bad), 'string');
  const s = box(), a = openGarden(s); a.name = ' Amber '; assert.equal(openGarden(s).name, 'Amber'); a.meet({ id: 'abcdefghij', g: random(), v: 1 }, true, 'Jo'); assert.equal(openGarden(s).pending.from, 'Jo'); a.branch(a.nodes[0], 0); assert.equal(openGarden(s).nodes[1].from, 'Jo'); assert.equal(openGarden(s).nodes[0].from, '');
  a.restart(); assert.equal(openGarden(s).name, 'Amber');
});
test('a cutting takes a whole branch, once a week, and the old tree keeps the rest', () => {
  const s = box(), a = openGarden(s), root = a.nodes[0], one = a.evolve(root, -1.2), two = a.evolve(one, -.6), three = a.evolve(two, -.4);
  Object.assign(one, { x: 10, y: -40 }); Object.assign(two, { x: 40, y: -70 }); Object.assign(three, { x: 75, y: -90 });
  assert.equal(a.cut(root), false, 'the first flower stays'); assert.equal(a.wait, 0); assert.ok(a.cut(two));
  assert.deepEqual(a.trees.map(t => t.length), [2, 2]); assert.equal(a.now, 1); assert.deepEqual(a.nodes, [two, three]); assert.deepEqual(a.trees[0], [root, one]);
  assert.equal(two.parent, null); assert.deepEqual(two.stock, { g: one.g, v: one.v }); assert.deepEqual([two.x, two.y], [0, 0]); assert.ok(Math.abs(two.dir + Math.PI / 2) < 1e-9);
  assert.ok(Math.abs(Math.hypot(three.x, three.y) - Math.hypot(35, 20)) < 1e-9 && three.y < 0, 'its shape is kept, turned upright'); assert.equal(one.kids.length, 0);
  assert.equal(a.wait, 7); assert.equal(a.cut(three), false, 'only once a week'); a.visit(0); assert.ok(a.evolve(one, 0), 'where it was cut can grow again');
  const b = openGarden(s); assert.deepEqual(b.trees.map(t => t.map(n => n.g)), a.trees.map(t => t.map(n => n.g))); assert.deepEqual(b.trees[1][0].stock.g, one.g); assert.equal(b.now, 0); assert.equal(b.wait, 7);
  const later = JSON.parse(s.d[KEY]); later.cut -= 7 * 864e5; const c = openGarden(box({ [KEY]: JSON.stringify(later) })); assert.equal(c.wait, 0); c.visit(1); assert.ok(c.cut(c.nodes[1])); assert.equal(c.trees.length, 3); assert.equal(branchOf(c.trees[0][0]).length, 3);
  c.trees[1][0].who = 'abcdefghij'; const before = c.vitality; c.meet({ id: 'abcdefghij', g: random(), v: 1 }); c.branch(c.nodes[0], 0); assert.ok(c.vitality - before < .1, 'people are remembered across trees');
});
test('codes: damaged ones are refused', () => {
  const g = random(), code = encodeCard('abcdefghij', g, .6); assert.deepEqual(decodeCard(code), { id: 'abcdefghij', g, v: .6 });
  for (const bad of ['', 'm3abc', code.slice(1), code + 'a', code.slice(0, 20) + (code[20] === 'a' ? 'b' : 'a') + code.slice(21), null]) assert.equal(decodeCard(bad), null);
});
test('alone a branch only gets longer; with someone any node can branch', () => {
  const s = box(), a = openGarden(s), root = a.nodes[0]; assert.ok(a.isNew);
  const one = a.evolve(root, -1.5); assert.equal(one.parent, root); assert.equal(a.evolve(root, -1), null); assert.equal(a.branch(root, -1), null);
  assert.equal(a.meet(decodeCard(a.card(root))), 'self'); assert.equal(a.meet(null), 'unknown');
  const g = random(); assert.equal(a.meet({ id: 'abcdefghij', g, v: 1 }), 'met');
  assert.deepEqual(openGarden(s).pending.g, g, 'a meeting survives a reload');
  const two = a.branch(root, -1); assert.deepEqual(two.theirs, g); assert.equal(root.kids.length, 2); assert.equal(a.pending, null);
  const b = openGarden(s); assert.ok(!b.isNew); assert.deepEqual(b.nodes.map(n => [n.g, b.nodes.indexOf(n.parent), n.theirs, n.who]), a.nodes.map(n => [n.g, a.nodes.indexOf(n.parent), n.theirs, n.who]));
});
test('two tabs, damaged saves, no storage, and a full tree', () => {
  const s = box(), a = openGarden(s), b = openGarden(s); b.evolve(b.nodes[0], 0); assert.ok(a.sync()); assert.equal(a.nodes.length, 2); assert.ok(!a.sync());
  const bad = box({ [KEY]: '{"id":"x"}' }), c = openGarden(bad); assert.equal(c.nodes.length, 1); assert.equal(bad.d[KEY + '-damaged'], '{"id":"x"}');
  const d = openGarden(null); let n = d.nodes[0]; while (n) n = d.evolve(n, 0); assert.equal(d.nodes.length, MOST); assert.ok(d.full);
});
