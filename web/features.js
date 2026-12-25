// Every emoji a creature can carry: [emoji, name, icebreaker].
// Lists are in gene order. Add new ones to the end, or saved creatures will change.
// Icebreakers ask about things, not about the person answering.
import { RARE, TRAIT_NAMES, visibleRare } from './genome.js';
import { COLORS } from './colors.js';

export const FEATURES = {
  top: [
    ['🏠', 'roof haircut', "What movie house would be the best to live in?"],
    ['🦌', 'antlers', "What's a walk around here worth taking?"],
    ['🐰', 'long ears', "What song never gets old?"],
    ['🐐', 'curved horns', "What food combination is wrong but delicious?"],
    ['🥬', 'leafy frill', "What vegetable deserves more respect?"],
    ['🍄', 'mushroom cap', "What's the best pizza topping?"],
    ['🤖', 'antennae', "What gadget should exist but doesn't?"],
    ['🌋', 'smoking peak', "What food is never worth the spice?"],
  ],
  eyes: [
    ['🪟', 'window eyes', "What's the best view around here?"],
    ['🍩', 'donut eyes', "What treat is worth crossing town for?"],
    ['🐈', 'cat eyes', "What show is impossible to watch just one episode of?"],
    ['🦉', 'owl eyes', "What's a good fact to know?"],
    ['🕷️', 'spider eyes', "What creature gets a bad rap?"],
    ['🐌', 'stalk eyes', "What show takes a while to get good?"],
    ['💻', 'pixel eyes', "What game holds up after all these years?"],
    ['🫐', 'blueberry eyes', "What's the best tiny food?"],
  ],
  body: [
    ['🪿', 'goose neck', "What animal would make the worst roommate?"],
    ['🦤', 'dodo shape', "What discontinued snack should come back?"],
    ['🍐', 'pear shape', "What two foods belong together?"],
    ['🔔', 'bell shape', "What's the best sound in the world?"],
    ['🧊', 'cube shape', "What snack is better frozen?"],
    ['🐋', 'whale shape', "What documentary is worth watching?"],
    ['🥒', 'cucumber shape', "What makes a perfect sandwich?"],
    ['👻', 'ghost hem', "What movie is the right amount of scary?"],
  ],
  pattern: [
    ['🥚', 'plain coloring', "What simple food is hard to beat?"],
    ['🌗', 'two-tone split', "What movie has the best twist?"],
    ['🏁', 'checkers', "What board game ruins friendships?"],
    ['🦓', 'stripes', "What animal looks made up?"],
    ['🐧', 'pale belly', "What's the most delicious thing near here?"],
    ['🦝', 'mask', "What movie has the best heist?"],
    ['⚡', 'zigzag', "What song works better than coffee?"],
    ['🍦', 'dipped color', "What's the best ice cream flavor?"],
  ],
  texture: [
    ['🥛', 'smooth skin', "What album is good for doing nothing?"],
    ['🐟', 'scales', "What dish tastes better than it looks?"],
    ['🐞', 'spots', "What's the best bug?"],
    ['🧸', 'fur', "What dish feels like a blanket?"],
    ['🌵', 'spikes', "What plant is impossible to kill?"],
    ['🪶', 'feathers', "What bird has the most personality?"],
    ['🧶', 'knit', "What's a good rainy day project?"],
    ['🚗', 'shine', "What song belongs on every road trip?"],
    ['🍓', 'seeds', "What fruit is worth waiting all year for?"],
  ],
};

// One per skin color, in the order of colors.js.
const COLOR_PROMPTS = [
  'What food tastes the most red?', 'What smell is the most orange?', 'What song sounds like a sunny day?',
  'What green food is the best one?', 'What movie feels blue, in a good way?', 'What song sounds purple?',
  "What's the best thing to dunk in a hot drink?", 'What movie has to be watched in the dark?', 'What plain food is secretly great?',
  "What's the best pink thing in nature?", 'What season smells the best?', 'What movie is perfect for a rainy day?',
];
const RAINBOW_PROMPT = 'What song belongs at every party?';
const STAR_EYES = ['⭐', 'star eyes', 'What movie set in space is the best one?'];

function feature(trait, genome) {
  if (trait === 'eyes' && visibleRare(genome) === RARE.starEyes) return STAR_EYES;
  return FEATURES[trait][genome[trait].type];
}

// The five color tiles, such as 🟧🟩⬜🟩🟧.
function colorRow(genome) {
  const { scheme, background, skin, accent } = genome.colors, rare = visibleRare(genome);
  if (rare === RARE.rainbow) return COLORS.slice(0, 5).map(c => c[0]);
  const s = COLORS[skin][0], b = scheme === 0 ? s : COLORS[background][0];
  const middle = rare === RARE.sunburst ? '🌞' : rare === RARE.sparkles ? '✨' : scheme === 2 ? COLORS[accent][0] : b;
  return [b, s, middle, s, b];
}

// Three rows of five: colors, features, colors.
export function emojiCode(genome) {
  const row = colorRow(genome).join('');
  return [row, TRAIT_NAMES.filter(t => t !== 'colors').map(t => feature(t, genome)[0]).join(''), row].join('\n');
}

export const nameOf = (trait, genome) => (trait === 'colors' ? 'colors' : feature(trait, genome)[1]);
export const iconOf = (trait, genome) => (trait === 'colors' ? colorRow(genome).slice(0, 3).join('') : feature(trait, genome)[0]);
export function promptFor(trait, genome) {
  if (trait !== 'colors') return feature(trait, genome)[2];
  return visibleRare(genome) === RARE.rainbow ? RAINBOW_PROMPT : COLOR_PROMPTS[genome.colors.skin];
}
export const allPrompts = genome => TRAIT_NAMES.map(trait => ({ trait, prompt: promptFor(trait, genome) }));
