import { goTogether } from './colors.js';

// Genes, breeding and vitality. Knows nothing about how a genome is drawn.
//
// Every gene is a whole number. A "kind" picks one of a fixed set of types;
// a "level" runs from 0 to 63 and can be blended. Renderers decide what they mean.

export const MAX = 63;
const kind = count => ({ count });
const level = { count: MAX + 1, blends: true };

export const TRAITS = {
  // scheme 0 shows the skin color only, 1 adds the background, 2 adds the accent
  colors: { scheme: kind(3), background: kind(12), skin: kind(12), accent: kind(12), shade: level, tint: level, backgroundShade: level, accentShade: level },
  top: { type: kind(8), size: level, width: level, tilt: level },
  eyes: { type: kind(8), size: level, gap: level, height: level },
  body: { type: kind(8), width: level, height: level },
  pattern: { type: kind(8), scale: level, position: level, tilt: level },
  texture: { type: kind(9), size: level, density: level, length: level },
};
export const TRAIT_NAMES = Object.keys(TRAITS);
export const RARE = { rainbow: 0, sunburst: 1, sparkles: 2, starEyes: 3 };
export const RARE_COUNT = 4;
export const RARE_FROM = 51; // the hidden rare gene shows at this vitality

export const START_VITALITY = 36;
export const GAIN_NEW = 14;
export const GAIN_REPEAT = 3; // less than a day's decay, so familiar faces alone can't sustain it
export const DAILY_DECAY = 5;

const pick = (n, rng) => Math.min(n - 1, Math.floor(rng() * n));
const clamp = n => Math.max(0, Math.min(MAX, Math.round(n)));
const copy = g => structuredClone(g);

function randomTrait(name, rng) {
  for (;;) {
    const out = {};
    for (const [gene, spec] of Object.entries(TRAITS[name])) out[gene] = pick(spec.count, rng);
    if (name !== 'colors' || goTogether(out)) return out;
  }
}
// Rainbow is the rarest of the hidden genes.
const randomRare = rng => (rng() < 0.1 ? RARE.rainbow : 1 + pick(RARE_COUNT - 1, rng));

export function randomGenome(rng = Math.random) {
  const g = { rare: randomRare(rng), vitality: START_VITALITY };
  for (const name of TRAIT_NAMES) g[name] = randomTrait(name, rng);
  return g;
}

export const visibleRare = g => (g.vitality >= RARE_FROM ? g.rare : -1);

// The types a creature shows, ignoring levels. Two with the same kinds differ only in degree.
export function kinds(g) {
  const rare = visibleRare(g), { scheme, background, skin, accent } = g.colors;
  const colors = rare === RARE.rainbow ? [] : [scheme, skin, scheme > 0 && background, scheme > 1 && accent];
  return JSON.stringify([rare, colors, rare === RARE.starEyes || g.eyes.type, g.top.type, g.body.type, g.pattern.type, g.texture.type]);
}

// ---- Text form: one URL-safe character per gene ----

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const ending = [[null, 'rare', RARE_COUNT], [null, 'vitality', MAX + 1]];
const LAYOUT = [...TRAIT_NAMES.flatMap(t => Object.entries(TRAITS[t]).map(([gene, s]) => [t, gene, s.count])), ...ending];
// Before most levels existed. Creatures saved then are upgraded, looking the same as before.
const LAYOUT_2 = [
  ['colors', 'scheme', 3], ['colors', 'background', 12], ['colors', 'skin', 12], ['colors', 'accent', 12],
  ['top', 'type', 8], ['top', 'size', 64], ['eyes', 'type', 8], ['eyes', 'size', 64],
  ['body', 'type', 8], ['body', 'width', 64], ['body', 'height', 64], ['pattern', 'type', 8], ['texture', 'type', 9], ...ending,
];
export const GENOME_LENGTH = LAYOUT.length;

export const encodeGenome = g => LAYOUT.map(([t, gene]) => ABC[t ? g[t][gene] : g[gene]]).join('');

// Returns null for anything that isn't exactly a genome.
function read(text, layout) {
  if (typeof text !== 'string' || text.length !== layout.length) return null;
  const g = Object.fromEntries(TRAIT_NAMES.map(name => [name, {}]));
  for (let i = 0; i < layout.length; i++) {
    const [t, gene, count] = layout[i], n = ABC.indexOf(text[i]);
    if (n < 0 || n >= count) return null;
    (t ? g[t] : g)[gene] = n;
  }
  return g;
}
export const decodeGenome = text => read(text, LAYOUT);
export function decodeGenome2(text) {
  const old = read(text, LAYOUT_2);
  if (!old) return null;
  const g = {};
  for (const name of TRAIT_NAMES) {
    g[name] = {};
    for (const [gene, spec] of Object.entries(TRAITS[name])) {
      const n = old[name][gene];
      // Sizes had about a third of today's range.
      g[name][gene] = spec.blends ? (n === undefined ? 32 : clamp(32 + (n - 32) / 3)) : n;
    }
  }
  return { ...g, rare: old.rare, vitality: old.vitality };
}

const ID = /^[A-Za-z0-9_-]{10}$/;
export const isId = id => typeof id === 'string' && ID.test(id);
export function randomId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(10)), b => ABC[b & 63]).join('');
}

// The checksum only catches damaged links. It is not a security check.
function checksum(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
  return ABC[h & 63] + ABC[(h >>> 6) & 63];
}

const VERSION = 'm3';
export function encodeCard({ id, genome }) {
  const body = VERSION + id + encodeGenome(genome);
  return body + checksum(body);
}
export function decodeCard(text) {
  if (typeof text !== 'string' || text.length < 14) return null;
  const body = text.slice(0, -2), read = { m3: decodeGenome, m2: decodeGenome2 }[body.slice(0, 2)];
  if (!read || checksum(body) !== text.slice(-2)) return null;
  const id = body.slice(2, 12), genome = read(body.slice(12));
  return isId(id) && genome ? { id, genome } : null;
}

// ---- Change ----

function mutateTrait(g, name, rng) {
  const old = g[name];
  if (name === 'colors') {
    // Change one color that shows, or the scheme.
    const shown = [['scheme', 'skin'], ['scheme', 'skin', 'background'], ['scheme', 'skin', 'background', 'accent']][old.scheme];
    const gene = shown[pick(shown.length, rng)];
    const options = Array.from({ length: TRAITS.colors[gene].count }, (_, i) => ({ ...old, [gene]: i }))
      .filter(c => c[gene] !== old[gene] && goTogether(c));
    g.colors = options.length ? options[pick(options.length, rng)] : { ...old, scheme: (old.scheme + 1) % 3 };
    return;
  }
  const next = randomTrait(name, rng);
  if (next.type === old.type) next.type = (next.type + 1) % TRAITS[name].type.count;
  g[name] = next;
}

// Some of their colors: borrow one that works with ours, or return null.
function borrowColor(mine, theirs) {
  const tries = [
    { ...mine, accent: theirs.accent, accentShade: theirs.accentShade, scheme: 2 },
    { ...mine, accent: theirs.skin, accentShade: theirs.shade, scheme: 2 },
    { ...mine, background: theirs.background, backgroundShade: theirs.backgroundShade, scheme: Math.max(1, mine.scheme) },
  ];
  return tries.find(c => goTogether(c) && (c.accent !== mine.accent || c.background !== mine.background)) ?? null;
}

function shuffle(list, rng) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = pick(i + 1, rng);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Move one level up or down by `least` to `most`, turning back at the ends.
function nudge(g, trait, gene, least, most, rng) {
  const old = g[trait][gene], step = least + pick(most - least + 1, rng);
  g[trait][gene] = clamp(old + (old + step > MAX || (old - step >= 0 && rng() < 0.5) ? -step : step));
}
const levels = trait => Object.keys(TRAITS[trait]).filter(gene => TRAITS[trait][gene].blends);
function drift(g, traits, times, least, most, rng) {
  const moved = new Set(); // never the same one twice, which could undo itself
  while (moved.size < times) {
    const trait = traits[pick(traits.length, rng)], genes = levels(trait), gene = genes[pick(genes.length, rng)];
    if (moved.has(trait + gene)) continue;
    moved.add(trait + gene);
    nudge(g, trait, gene, least, most, rng);
  }
}

// Rare genes that show up as part of an ordinary trait.
const RARE_TRAIT = { [RARE.rainbow]: 'colors', [RARE.starEyes]: 'eyes' };

// The trait to ask about: one of theirs that differs from mine, if there is one.
export function traitToAsk(mine, theirs, rng = Math.random) {
  const differs = t => (t === 'colors' ? ['scheme', 'background', 'skin', 'accent'].some(k => mine[t][k] !== theirs[t][k]) : mine[t].type !== theirs[t].type);
  const options = TRAIT_NAMES.filter(differs);
  const from = options.length ? options : TRAIT_NAMES;
  return from[pick(from.length, rng)];
}

// Three offspring, each `mine` with one trait of theirs: the one that was asked about, and two others.
// The trait arrives slightly mutated, and a few of mine drift too.
// Whole new types only fill in when the two creatures have too little that differs.
export function litter(mine, theirs, asked, vitality, rng = Math.random) {
  const rest = shuffle(TRAIT_NAMES.filter(t => t !== asked), rng);
  const start = { ...copy(mine), vitality: clamp(vitality) };
  const seen = new Set([kinds(start)]), kids = [];
  const take = trait => {
    const g = copy(start);
    // Colors change the most at a glance, so borrow just one where possible.
    g[trait] = (trait === 'colors' && borrowColor(mine.colors, theirs.colors)) || copy(theirs[trait]);
    if (RARE_TRAIT[visibleRare(theirs)] === trait) g.rare = theirs.rare;
    for (const gene of levels(trait)) nudge(g, trait, gene, 5, 16, rng);
    drift(g, TRAIT_NAMES.filter(t => t !== trait), 3, 8, 18, rng);
    return g;
  };
  const mutate = trait => { const g = copy(start); mutateTrait(g, trait, rng); drift(g, TRAIT_NAMES.filter(t => t !== trait), 3, 8, 18, rng); return g; };
  const quiet = rest.filter(t => t !== 'colors');
  const add = tries => {
    for (const attempt of tries) {
      const g = attempt();
      if (seen.has(kinds(g))) continue; // never offer two alike, or no real change
      seen.add(kinds(g));
      kids.push(g);
      return;
    }
  };
  const mutations = Array.from({ length: 40 }, (_, i) => () => mutate(quiet[i % quiet.length]));
  add([() => take(asked), ...mutations]);
  for (let i = 0; i < 2; i++) add([...rest.map(t => () => take(t)), ...mutations]);
  // A hidden gene may cross over without anyone being told.
  for (const g of kids) if (rng() < 0.35 && visibleRare(g) < 0) g.rare = rng() < 0.5 ? theirs.rare : randomRare(rng);
  return shuffle(kids, rng);
}

export const vitalityAfterMeeting = (vitality, isNew) => clamp(vitality + (isNew ? GAIN_NEW : GAIN_REPEAT));

// ---- Days ----

export function localDay(date = new Date()) {
  const p = n => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}
export function daysBetween(from, to) {
  const n = d => { const [y, m, day] = d.split('-').map(Number); return Date.UTC(y, m - 1, day); };
  return Math.round((n(to) - n(from)) / 86400000);
}

// One quiet day: a little less vitality and a small solo mutation.
// Two levels drift; one day in four a trait also changes type.
export function passDays(genome, days, rng = Math.random) {
  const g = copy(genome), changed = new Set();
  if (!(days > 0)) return { genome: g, changed: [] };
  g.vitality = clamp(g.vitality - DAILY_DECAY * days);
  for (let d = 0; d < Math.min(days, 14); d++) {
    if (rng() < 0.25) {
      const t = ['top', 'eyes', 'pattern', 'texture'][pick(4, rng)];
      mutateTrait(g, t, rng);
      changed.add(t);
    }
    drift(g, TRAIT_NAMES, 2, 8, 16, rng);
  }
  return { genome: g, changed: [...changed] };
}
