import test from 'node:test';
import assert from 'node:assert/strict';
import * as G from '../web/genome.js';
import { creature } from '../web/creature.js';
import { allPrompts, emojiCode, FEATURES } from '../web/features.js';
import { goTogether } from '../web/colors.js';
import { ONCE_A_DAY, openStore, createGame } from '../web/state.js';

function seeded(n) {
  return () => { n = (n + 0x6d2b79f5) | 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
}
// A trait without its levels.
const kindsOf = trait => JSON.stringify(['type', 'scheme', 'background', 'skin', 'accent'].map(k => trait[k]));
const fakeStorage = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) }; };
const phone = (seed, clock, storage = fakeStorage()) => createGame(openStore(storage), { rng: seeded(seed), now: () => clock.now });
const card = g => { const s = g.load(); return G.encodeCard(s); };

test('genomes and cards survive a round trip', () => {
  const rng = seeded(1);
  for (let i = 0; i < 500; i++) {
    const genome = G.randomGenome(rng); genome.vitality = i % 64;
    assert.deepEqual(G.decodeGenome(G.encodeGenome(genome)), genome);
    const id = G.randomId();
    assert.deepEqual(G.decodeCard(G.encodeCard({ id, genome })), { id, genome });
  }
});

test('damaged, out-of-range or hostile cards are rejected', () => {
  const good = G.encodeCard({ id: 'abcdefghij', genome: G.randomGenome(seeded(2)) });
  for (let i = 0; i < good.length; i++) {
    assert.equal(G.decodeCard(good.slice(0, i)), null);
    assert.equal(G.decodeCard(good.slice(0, i) + '<' + good.slice(i + 1)), null);
  }
  for (const bad of ['', null, undefined, 'm1' + good.slice(2), 'm2' + good.slice(2), '<img src=x onerror=alert(1)>', good + 'A']) assert.equal(G.decodeCard(bad), null);
  assert.equal(G.decodeGenome('_'.repeat(G.GENOME_LENGTH)), null);
});

test('a litter is three creatures, each one visible change from mine', () => {
  const rng = seeded(3);
  for (let n = 0; n < 1000; n++) {
    const mine = G.randomGenome(rng), theirs = n % 10 ? G.randomGenome(rng) : structuredClone(mine), vitality = n % 2 ? 40 : 60;
    mine.vitality = theirs.vitality = n % 64;
    const asked = n % 3 ? G.traitToAsk(mine, theirs, rng) : G.TRAIT_NAMES[n % 6], kids = G.litter(mine, theirs, asked, vitality, rng);
    assert.equal(kids.length, 3);
    assert.equal(new Set([...kids, { ...mine, vitality }].map(G.kinds)).size, 4);
    for (const k of kids) {
      assert.deepEqual(G.decodeGenome(G.encodeGenome(k)), k);
      assert.equal(k.vitality, vitality);
      assert.ok(goTogether(k.colors));
      const changed = G.TRAIT_NAMES.filter(t => kindsOf(k[t]) !== kindsOf(mine[t]));
      assert.ok(changed.length <= 1, changed.join());
    }
  }
});

test('the trait asked about is one of theirs, and turns up in the litter', () => {
  const rng = seeded(7);
  for (let n = 0; n < 500; n++) {
    const mine = G.randomGenome(rng), theirs = G.randomGenome(rng), asked = G.traitToAsk(mine, theirs, rng);
    const kids = G.litter(mine, theirs, asked, 40, rng), changed = kids.map(k => G.TRAIT_NAMES.find(t => kindsOf(k[t]) !== kindsOf(mine[t])));
    assert.ok(changed.includes(asked));
    assert.equal(new Set(changed).size, 3, 'three different traits');
    // Colors are the exception: usually only one is borrowed.
    kids.forEach((k, i) => {
      const t = changed[i];
      const borrowed = t === 'colors' || k[t].type === theirs[t].type;
      if (!borrowed) { // a new type only when there's too little of theirs to offer
        assert.ok(G.TRAIT_NAMES.filter(x => x !== 'colors' && mine[x].type !== theirs[x].type).length < 3);
        return;
      }
      // Every trait that crosses over is close to theirs, but never an exact copy.
      if (t !== 'colors') for (const gene of Object.keys(k[t])) if (gene !== 'type') {
        const gap = Math.abs(k[t][gene] - theirs[t][gene]);
        assert.ok(gap >= 5 && gap <= 16, `${t}.${gene} moved ${gap}`);
      }
      assert.notEqual(JSON.stringify(G.TRAIT_NAMES.filter(x => x !== t).map(x => k[x])), JSON.stringify(G.TRAIT_NAMES.filter(x => x !== t).map(x => mine[x])), 'some of mine drifts too');
    });
  }
});

test('creatures and codes from before the new levels are upgraded', () => {
  const old = 'BDFJAgBgCgpCDBk', id = 'abcdefghij', clock = { now: new Date(2026, 0, 1) };
  const g = G.decodeGenome2(old);
  assert.deepEqual([g.colors.background, g.top.type, g.body.type, g.vitality], [3, 0, 2, 36]);
  assert.ok(G.decodeGenome(G.encodeGenome(g)));
  const storage = fakeStorage();
  storage.setItem('meeutate-2', JSON.stringify({ id, genome: old, day: '2026-01-01', met: { bbbbbbbbbb: '2026-01-01' }, changed: [], pending: null }));
  const s = phone(1, clock, storage).load();
  assert.equal(s.id, id); assert.deepEqual(s.genome, g); assert.equal(s.met.bbbbbbbbbb, '2026-01-01');
});

test('levels make a visible difference within every type', () => {
  const rng = seeded(8);
  const strip = svg => svg.replace(/e?c\d+|--[wt]:[^;"]+/g, '');
  const still = new Set(['pattern.0', 'texture.0']); // plain and smooth have nothing to vary
  for (const [trait, genes] of Object.entries(G.TRAITS)) for (let type = 0; type < (genes.type?.count ?? 1); type++) {
    const g = G.randomGenome(rng); g.vitality = 50; g.rare = 2; g.colors = { ...g.colors, scheme: 2, background: 4, skin: 1, accent: 8 };
    if (genes.type) g[trait].type = type;
    const all = n => strip(creature({ ...g, [trait]: Object.fromEntries(Object.entries(g[trait]).map(([k, v]) => [k, genes[k].blends ? n : v])) }));
    if (!still.has(`${trait}.${type}`)) assert.ok(all(5) !== all(60), `${trait} ${type}`);
  }
});

test('quiet days lower vitality and change the creature a little', () => {
  const rng = seeded(4);
  for (let i = 0; i < 300; i++) {
    const g = G.randomGenome(rng), { genome } = G.passDays(g, 1, rng);
    assert.equal(genome.vitality, g.vitality - G.DAILY_DECAY);
    assert.notEqual(G.encodeGenome({ ...genome, vitality: g.vitality }), G.encodeGenome(g));
    assert.ok(G.decodeGenome(G.encodeGenome(genome)));
  }
  const g = G.randomGenome(rng);
  assert.equal(G.passDays(g, 1000, rng).genome.vitality, 0);
  assert.deepEqual(G.passDays(g, 0, rng).genome, g);
  assert.ok(G.GAIN_REPEAT < G.DAILY_DECAY && G.DAILY_DECAY < G.GAIN_NEW);
});

test('days are counted by local calendar date', () => {
  assert.equal(G.localDay(new Date(2026, 11, 24, 23, 59)), '2026-12-24');
  assert.equal(G.daysBetween('2026-12-31', '2027-01-01'), 1);
  assert.equal(G.daysBetween('2026-03-01', '2026-04-01'), 31);
});

test('every genome can be drawn and has a prompt for each trait', () => {
  const rng = seeded(5);
  for (let i = 0; i < 1000; i++) {
    const g = G.randomGenome(rng); g.vitality = i % 64;
    assert.doesNotMatch(creature(g), /NaN|undefined|Infinity/);
    assert.equal(allPrompts(g).filter(p => p.prompt).length, 6);
    const rows = emojiCode(g).split('\n').map(r => [...new Intl.Segmenter().segment(r)].length);
    assert.deepEqual(rows, [5, 5, 5]);
  }
  // Every option draws something different, and no emoji is used twice.
  const base = G.randomGenome(rng); base.vitality = 50; base.colors = { scheme: 2, background: 0, skin: 10, accent: 8 };
  const all = [];
  for (const [trait, list] of Object.entries(FEATURES)) {
    assert.equal(list.length, G.TRAITS[trait].type.count);
    const drawn = list.map((f, type) => creature({ ...base, [trait]: { ...base[trait], type } }).replace(/c\d+|--[wt]:[^;"]+/g, ''));
    assert.equal(new Set(drawn).size, list.length);
    all.push(...list.map(f => f[0]));
  }
  assert.equal(new Set(all).size, all.length);
  // Every question is a question, and none repeats.
  const asked = Object.values(FEATURES).flat().map(f => f[2]);
  for (let skin = 0; skin < 12; skin++) asked.push(allPrompts({ ...base, colors: { ...base.colors, skin } })[0].prompt);
  assert.equal(new Set(asked).size, asked.length);
  for (const q of asked) assert.match(q, /^What.*\?$/);
});

test('a meeting: strangers count more, and yourself never', () => {
  const clock = { now: new Date(2026, 0, 1, 12) }, a = phone(1, clock), b = phone(2, clock);
  const id = b.load().id;
  const play = () => { a.reveal(id); a.keep(id, 0); };
  a.load();
  assert.equal(a.scan(card(a)), 'self');
  assert.equal(a.scan('nonsense'), 'bad');
  assert.equal(a.scan(card(b)), 'started');
  play();
  assert.equal(a.load().genome.vitality, G.START_VITALITY + G.GAIN_NEW);
  if (ONCE_A_DAY) assert.equal(a.scan(card(b)), 'today');
  else { // the same person again, straight away
    const again = phone(1, clock); again.load();
    for (let i = 0; i < 5; i++) { assert.equal(again.scan(card(b)), 'started'); again.reveal(id); again.keep(id, i % 3); }
    assert.equal(again.load().genome.vitality, Math.min(G.MAX, G.START_VITALITY + G.GAIN_NEW + 4 * G.GAIN_REPEAT));
  }
  clock.now = new Date(2026, 0, 2, 1);
  assert.equal(a.load().genome.vitality, G.START_VITALITY + G.GAIN_NEW - G.DAILY_DECAY);
  assert.equal(a.scan(card(b)), 'started');
  play();
  assert.equal(a.load().genome.vitality, G.START_VITALITY + G.GAIN_NEW - G.DAILY_DECAY + G.GAIN_REPEAT);
});

test('scanning again resumes the same litter instead of rerolling it', () => {
  const clock = { now: new Date(2026, 0, 1) }, a = phone(1, clock), b = phone(2, clock), id = b.load().id;
  a.scan(card(b)); a.keep(id, 0);
  assert.ok(a.load().pending, 'nothing can be kept before the reveal');
  a.reveal(id);
  const kids = a.load().pending.kids;
  assert.equal(a.scan(card(b)), 'resumed');
  assert.deepEqual(a.load().pending.kids, kids);
  assert.equal(a.load().pending.revealed, true);
});

test('works without storage, and recovers from corrupt storage', () => {
  const clock = { now: new Date(2026, 0, 1) }, broken = { getItem() { throw 1; }, setItem() { throw 1; }, removeItem() {} };
  for (const s of [broken, null]) { const g = phone(1, clock, s); assert.equal(g.saves, false); assert.equal(g.load().id, g.load().id); }
  for (const text of ['{', 'null', '[]', '{"genome":"x"}']) assert.ok(phone(1, clock, { ...fakeStorage(), getItem: () => text }).load().genome);
});
