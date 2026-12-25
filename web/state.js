// What one phone remembers, and the rules for a meeting. No page code here.
import {
  TRAIT_NAMES, randomGenome, randomId, isId, encodeGenome, decodeGenome, decodeGenome2, decodeCard,
  litter, traitToAsk, vitalityAfterMeeting, passDays, localDay, daysBetween,
} from './genome.js';

// Off while testing, so the same two people can keep meeting. Turn it back on before real use.
export const ONCE_A_DAY = false;
const KEY = 'meeutate-3', OLD_KEY = 'meeutate-2'; // raise these when the genes change shape, and upgrade the old ones
const isDay = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d);
const traits = list => (Array.isArray(list) ? list.filter(t => TRAIT_NAMES.includes(t)) : []);

export function openStore(storage) {
  let memory = null, works = true;
  try { storage.setItem(KEY + '-test', '1'); storage.removeItem(KEY + '-test'); } catch { works = false; }
  return {
    get saves() { return works; },
    read() { if (!works) return memory; try { return storage.getItem(KEY); } catch { return memory; } },
    readOld() { if (!works) return null; try { return storage.getItem(OLD_KEY); } catch { return null; } },
    write(text) { memory = text; if (works) try { storage.setItem(KEY, text); } catch { works = false; } },
  };
}

const pack = s => JSON.stringify({
  ...s,
  genome: encodeGenome(s.genome),
  pending: s.pending && {
    ...s.pending,
    theirs: encodeGenome(s.pending.theirs),
    kids: s.pending.kids.map(encodeGenome),
  },
});

function unpack(text, decode = decodeGenome) {
  let raw;
  try { raw = JSON.parse(text); } catch { return null; }
  const genome = decode(raw?.genome);
  if (!genome || !isId(raw.id) || !isDay(raw.day)) return null;
  const met = {};
  for (const [id, day] of Object.entries(raw.met ?? {})) if (isId(id) && isDay(day)) met[id] = day;
  let pending = null;
  const p = raw.pending, theirs = decodeGenome(p?.theirs);
  if (theirs && isId(p.id) && isDay(p.day)) {
    const kids = Array.isArray(p.kids) ? p.kids.map(decodeGenome) : [];
    if (kids.length === 3 && kids.every(Boolean) && TRAIT_NAMES.includes(p.asked)) pending = {
      id: p.id, theirs, day: p.day, asked: p.asked, kids,
      begun: p.begun === true, since: Number.isFinite(p.since) ? p.since : 0, revealed: p.revealed === true,
    };
  }
  return { id: raw.id, genome, day: raw.day, met, changed: traits(raw.changed), pending };
}

export function createGame(store, { rng = Math.random, now = () => new Date() } = {}) {
  let s, isNew = false;
  const today = () => localDay(now());
  const save = () => store.write(pack(s));

  // Always start from what's saved, because another tab may have moved on.
  function load() {
    const found = unpack(store.read()) ?? unpack(store.readOld(), decodeGenome2);
    if (!found) isNew = true;
    s = found ?? { id: randomId(), genome: randomGenome(rng), day: today(), met: {}, changed: [], pending: null };
    const days = daysBetween(s.day, today());
    if (days > 0) {
      const next = passDays(s.genome, days, rng);
      s.genome = next.genome;
      s.changed = next.changed;
      s.pending = null; // an unfinished meeting doesn't carry over to another day
    }
    s.day = today(); // if the clock went backward, just start counting from here
    save();
    return s;
  }
  const change = fn => { load(); const result = fn(s); save(); return result; };
  const inMeeting = (id, fn) => change(state => { if (state.pending?.id === id) fn(state.pending, state); });

  return {
    load,
    // 'started' | 'resumed' | 'self' | 'today' | 'bad'
    scan: (text, fromLink = false) => change(state => {
      const card = decodeCard(text);
      if (!card) return 'bad';
      if (card.id === state.id) return 'self';
      if (ONCE_A_DAY && state.met[card.id] === today()) return 'today';
      if (state.pending?.id === card.id) return 'resumed';
      const asked = traitToAsk(state.genome, card.genome, rng);
      // The litter is settled at the scan, so refreshing or scanning again can't reroll it.
      state.pending = {
        id: card.id, theirs: card.genome, day: today(), asked,
        kids: litter(state.genome, card.genome, asked, vitalityAfterMeeting(state.genome.vitality, !(card.id in state.met)), rng),
        begun: !(isNew && fromLink), since: now().getTime(), revealed: false, // someone brand new sees their own creature first
      };
      return 'started';
    }),
    begin: id => inMeeting(id, p => { if (!p.begun) { p.begun = true; p.since = now().getTime(); } }),
    reveal: id => inMeeting(id, p => { if (p.begun) p.revealed = true; }),
    keep: (id, index) => inMeeting(id, (p, state) => {
      const kid = p.revealed && p.kids[index];
      if (!kid) return;
      state.changed = TRAIT_NAMES.filter(t => (t === 'colors' ? JSON.stringify(kid[t]) !== JSON.stringify(state.genome[t]) : kid[t].type !== state.genome[t].type));
      state.genome = kid;
      state.met[p.id] = today();
      state.pending = null;
    }),
    get saves() { return store.saves; },
  };
}
