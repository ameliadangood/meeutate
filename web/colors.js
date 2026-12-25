// The 12 colors, and which combinations stay readable on a creature.
export const COLORS = [
  ['🟥', '#e5322d'], ['🟧', '#ff7a2b'], ['🟨', '#ffd02e'], ['🟩', '#2fb35a'], ['🟦', '#2f62ea'], ['🟪', '#8a3fd1'],
  ['🟫', '#8a5236'], ['⬛', '#1d1828'], ['⬜', '#ffffff'], ['🩷', '#ff8fc0'], ['🩵', '#8fe0ff'], ['🩶', '#a9a7b4'],
];
export const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const far = (a, b) => { const x = rgb(a), y = rgb(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
export function goTogether({ background, skin, accent }) {
  const [b, s, a] = [background, skin, accent].map(i => COLORS[i][1]);
  return far(b, s) > 135 && far(s, a) > 135 && far(b, a) > 105;
}
