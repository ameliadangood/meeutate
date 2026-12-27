// A picture of your tree to send or post, on a tall card.
import { makeView } from './view.js';
const W = 360, H = 450, X = 3; // 1080 by 1350
const jpeg = c => new Promise(done => c.toBlob(done, 'image/jpeg', .93));
function name(k) { k.setTransform(X, 0, 0, X, 0, 0); k.globalAlpha = 1; k.fillStyle = '#aeb8d6'; k.font = '600 13px system-ui,sans-serif'; k.textAlign = 'center'; k.textBaseline = 'alphabetic'; k.fillText('meeutate', W / 2, H - 20); }
export function treePicture(nodes) {
  const c = document.createElement('canvas'), view = makeView(c, () => nodes); view.resize(W, H, X); view.draw(performance.now() / 1000, { head: 18 }); name(c.getContext('2d')); return jpeg(c);
}
