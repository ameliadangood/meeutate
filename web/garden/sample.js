// Grows a made-up tree of any size, for trying out big ones. Open /garden/?test=50. It never touches the saved garden.
import { starter, step } from './genes.js';
import { randomId } from '../genome.js';
export const SIZES = [1, 5, 10, 25, 50, 100];
export const memory = () => { const d = {}; return { getItem: k => d[k] ?? null, setItem: (k, v) => { d[k] = v; } }; };
const any = list => list[Math.floor(Math.random() * list.length)];
// A made-up friend's flower. Its ID says nobody is waiting for a reply.
export const NOBODY = 'stranger00', madeUp = (name = any(['Wren', 'Moth', 'Juniper', 'Pip', ''])) => ({ play: randomId(), id: NOBODY, g: starter(), v: step(.2 + Math.random() * .7), name });
// Mostly with friends, with some stretches alone. People mostly choose recent flowers.
export function fill(garden, size) {
  while (garden.count < size) {
    let n = garden.nodes[Math.floor(Math.random() ** 1.7 * Math.min(12, garden.nodes.length))];
    if (Math.random() < .75) { garden.meet(madeUp()); garden.mate(n); } else for (let days = 1 + Math.floor(Math.random() * 6); days-- && garden.count < size;) n = garden.grow(n, Math.floor(Math.random() * 3));
  }
}
