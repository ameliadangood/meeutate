// Grows a made-up tree of any size, for trying out big ones. Open /garden/?test=50. It never touches the saved garden.
import { stranger } from './genes.js';
export const SIZES = [5, 10, 25, 50, 100, 400];
export const memory = () => { const d = {}; return { getItem: k => d[k] ?? null, setItem: (k, v) => { d[k] = v; } }; };
const any = list => list[Math.floor(Math.random() * list.length)];
// About one meeting for every four days alone. People mostly keep growing their newest branches.
export function fill(garden, tree, size) {
  while (garden.nodes.length < size) {
    const alone = garden.nodes.length % 5 !== 4, leaves = garden.leaves(), n = !alone ? any(garden.nodes) : Math.random() < .5 ? leaves.at(-1) : any(leaves), dir = tree.direction(n, !alone);
    if (!alone) garden.meet(stranger());
    const kid = alone ? garden.evolve(n, dir, Math.floor(Math.random() * 3)) : garden.branch(n, dir);
    kid.x = n.x + Math.cos(kid.dir) * 40; kid.y = n.y + Math.sin(kid.dir) * 40;
    if (garden.nodes.length % 10 === 0) tree.reload(15);
  }
}
