// Pictures to send or post: one flower, or a whole tree, on a tall card.
import { express } from './genes.js';
import { draw } from './flower.js';
import { makeView } from './view.js';
const W = 360, H = 450, X = 3; // 1080 by 1350
const jpeg = c => new Promise(done => c.toBlob(done, 'image/jpeg', .93));
function name(k) { k.setTransform(X, 0, 0, X, 0, 0); k.globalAlpha = 1; k.fillStyle = '#aeb8d6'; k.font = '600 13px system-ui,sans-serif'; k.textAlign = 'center'; k.textBaseline = 'alphabetic'; k.fillText('meeutate', W / 2, H - 20); }
export function flowerPicture(n) {
  const c = document.createElement('canvas'), k = c.getContext('2d'), f = document.createElement('canvas'); c.width = W * X; c.height = H * X; f.width = f.height = 336 * X;
  const g = k.createLinearGradient(0, 0, 0, c.height); g.addColorStop(0, '#070a18'); g.addColorStop(.6, '#101a38'); g.addColorStop(1, '#080b1a'); k.fillStyle = g; k.fillRect(0, 0, c.width, c.height);
  draw(f, express(n.g, n.v), performance.now() / 1000); k.drawImage(f, (c.width - f.width) / 2, 40 * X); name(k); return jpeg(c);
}
export function treePicture(nodes) {
  const c = document.createElement('canvas'), view = makeView(c, () => nodes); view.resize(W, H, X); view.draw(performance.now() / 1000, { head: 18 }); name(c.getContext('2d')); return jpeg(c);
}
