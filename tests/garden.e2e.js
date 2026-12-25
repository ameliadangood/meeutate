// Separate phones grow trees and send each other flowers.
// Needs Playwright with Chromium already installed. Pass a folder to save screenshots.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright'), { PNG } = require('pngjs');
const root = new URL('../web/', import.meta.url).pathname, shots = process.argv[2], TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer(async (req, res) => {
  try { const path = normalize(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'), data = await readFile(join(root, path)); res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'text/plain' }).end(data); } catch { res.writeHead(404).end(); }
}).listen(0);
await new Promise(r => server.once('listening', r));
const base = `http://localhost:${server.address().port}/garden/`, GPU = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'], errors = [], browsers = [];
async function phone(name, { args = [], ...options } = {}) {
  const b = await chromium.launch({ args: [...GPU, ...args] }); browsers.push(b);
  const context = await b.newContext({ viewport: { width: 360, height: 680 }, hasTouch: true, isMobile: true, ...options }); context.setDefaultTimeout(20000);
  context.on('page', p => { p.on('pageerror', e => errors.push(`${name}: ${e.message}`)); p.on('console', m => ['error', 'warning'].includes(m.type()) && !/GL Driver|GPU stall|willReadFrequently/.test(m.text()) && errors.push(`${name}: ${m.text()}`)); p.on('request', r => { if (!r.url().startsWith(new URL('/', base)) && !/^(data|blob):/.test(r.url())) errors.push(`${name}: outside request ${r.url()}`); }); });
  return context;
}
const open = async (context, url = base) => { const p = await context.newPage(); await p.goto(url); await p.waitForFunction(() => localStorage.getItem('meeutate-garden-2')); return p; };
const saved = p => p.evaluate(() => { const s = JSON.parse(localStorage.getItem('meeutate-garden-2')); return { ...s, nodes: s.trees[s.now] }; });
const click = (p, name) => p.getByRole('button', { name, exact: true }).click();
const shot = async (p, name) => { if (shots) await p.screenshot({ path: join(shots, `g-${name}.png`) }); };
// Nothing runs off the screen, and no two controls overlap.
const fits = async p => assert.deepEqual(await p.evaluate(() => {
  const out = [], seen = [...document.querySelectorAll('main > button, #bar button, .card, #say, #kinCard, #sizes, #brood button, #sheet > div > *')].filter(e => e.getClientRects().length && (document.querySelector('#sheet').hidden || e.closest('#sheet')) && getComputedStyle(e).display !== 'none').map(e => [e.id || e.textContent || e.firstChild?.ariaLabel, e.getBoundingClientRect()]);
  if (document.documentElement.scrollWidth > innerWidth) out.push('too wide'); for (const x of document.querySelectorAll('section:not([hidden])')) if (x.scrollHeight > x.clientHeight + 1) out.push('scrolls');
  seen.forEach(([a, r], i) => { if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(`${a} is off screen`); seen.slice(i + 1).forEach(([b, q]) => { if (r.left < q.right - 3 && q.left < r.right - 3 && r.top < q.bottom - 3 && q.top < r.bottom - 3) out.push(`${a} overlaps ${b}`); }); }); return out;
}), []);
const colorful = p => p.locator('#tree').evaluate(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 40) if (Math.max(d[i], d[i + 1], d[i + 2]) > 150) n++; return n; });

const DAY = 864e5, later = (p, days) => p.evaluate(ms => { const D = Date, now = D.now; window.Date = class extends D { constructor(...x) { super(...(x.length ? x : [now() + ms])); } static now() { return now() + ms; } }; }, days * DAY);
const key = async (p, ...keys) => { await p.locator('#tree').focus(); for (const k of keys) await p.keyboard.press(k); }, up = n => Array(n).fill('ArrowUp');
const sprouts = p => p.locator('#brood button'), pickOne = async (p, i = 0) => { const n = (await saved(p)).nodes.length; await sprouts(p).nth(i).click(); assert.equal((await saved(p)).nodes.length, n + 1); };
// Where a flower is on screen, found by its brightness.
const flowerAt = (p, from = 0, to = 1e4) => p.evaluate(([from, to]) => { const c = document.querySelector('#tree'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height), k = c.width / c.clientWidth; let x = 0, y = 0, n = 0; for (let i = 0; i < d.data.length; i += 4) if (i / 4 / c.width / k >= from && i / 4 / c.width / k < to && Math.max(d.data[i], d.data[i + 1], d.data[i + 2]) > 190) { x += i / 4 % c.width; y += Math.floor(i / 4 / c.width); n++; } return [x / n / k, y / n / k]; }, [from, to]);
// Up close, what it grew from is below and what grew from it is above.
const beside = async (p, way) => { const { width: w, height: h } = p.viewportSize(); await p.touchscreen.tap(w / 2, h * .43 + way * Math.min(w * .41, h * .24) / 30 * 40); await p.waitForTimeout(1200); };
async function growing() {
  const c = await phone('ben'), p = await open(c); await p.getByText('This flower is yours. Tap it.').waitFor(); await p.waitForTimeout(700); await fits(p); await shot(p, '1-start'); assert.ok(await colorful(p) > 20);
  await p.touchscreen.tap(...await flowerAt(p)); await sprouts(p).nth(2).waitFor(); assert.equal(await sprouts(p).count(), 3); await p.waitForTimeout(3000); await fits(p); await shot(p, '2-sprouts');
  const three = (await saved(p)).nodes[0].b; await p.touchscreen.tap(20, 400); await p.getByRole('button', { name: 'Share tree' }).waitFor(); await p.waitForTimeout(1500); await p.touchscreen.tap(...await flowerAt(p)); await sprouts(p).nth(2).waitFor(); assert.deepEqual((await saved(p)).nodes[0].b, three, 'looking again shows the same three');
  await p.waitForTimeout(1200); await pickOne(p, 2); assert.equal((await saved(p)).nodes[1].g, three[2]); await p.waitForTimeout(2500); await fits(p); await shot(p, '3-tree');
  // Once a day: the usual close-up is just the flower.
  await key(p, 'ArrowUp', 'Enter'); await p.getByRole('button', { name: 'Share flower' }).waitFor(); assert.equal(await sprouts(p).count() && await p.locator('#sprouts').isVisible(), false); await p.waitForTimeout(2500); await fits(p); await shot(p, '4-usual');
  const leaf = () => p.locator('#regrow').isVisible(); assert.ok(await leaf()); await beside(p, 1); assert.ok(!await leaf(), 'tapping below goes to what it grew from'); await fits(p); await shot(p, '4-parent'); await beside(p, -1); assert.ok(await leaf(), 'tapping above goes to what grew from it');
  await click(p, 'Back to tree'); await p.waitForTimeout(2500); await p.touchscreen.tap(...await flowerAt(p, 680 - 96 - 80, 680 - 96 - 36)); await p.getByRole('button', { name: 'Share flower' }).waitFor(); assert.ok(!await leaf(), 'the first flower can be tapped on the tree'); await click(p, 'Back to tree');
  await p.reload(); await key(p, 'ArrowUp', 'Enter'); assert.equal(await p.locator('#sprouts').isVisible(), false, 'reloading does not help'); await click(p, 'Test: grow again today'); await sprouts(p).nth(2).waitFor(); await click(p, 'Back to tree');
  await later(p, 1); await key(p, 'Enter'); await sprouts(p).nth(2).waitFor(); await pickOne(p); await key(p, 'ArrowDown', 'Enter'); assert.equal(await p.locator('#sprouts').isVisible(), false, 'only the end of a branch grows'); assert.equal(await p.locator('#regrow').isVisible(), false);
  await p.keyboard.press('Escape'); await click(p, 'Start over'); await click(p, 'Lose this tree?'); await p.getByText('This flower is yours. Tap it.').waitFor(); assert.equal((await saved(p)).nodes.length, 1);
}
async function sending() {
  // Sending a flower as a link, from one phone to a new one and back again.
  const share = c => c.addInitScript(() => { navigator.canShare = () => true; navigator.share = async d => { window.sent = { text: d.text, files: await Promise.all((d.files ?? []).map(async f => { const i = await createImageBitmap(f); return [f.name, f.type, i.width, i.height, f.size]; })) }; }; });
  const send = async (p, name) => { await click(p, name); if (name === 'Share flower') await click(p, 'Picture'); await p.waitForFunction(() => window.sent); const s = await p.evaluate(() => { const s = window.sent; window.sent = null; return s; }); assert.deepEqual(s.files[0].slice(1, 4), ['image/jpeg', 1080, 1350]); assert.ok(s.files[0][4] > 25000, 'the picture has something in it'); return s; };
  const a = await phone('sender', { permissions: ['clipboard-read', 'clipboard-write'] }), b = await phone('friend'); await share(a); await share(b);
  const p = await open(a); await key(p, 'Enter'); await pickOne(p, 1); await key(p, 'ArrowUp', 'Enter'); const one = await send(p, 'Share flower'), link = one.text.split(': ')[1]; assert.equal(one.files[0][0], 'flower.jpg');
  // Just the link, this time with a nickname.
  await click(p, 'Share flower'); await p.locator('#nick').fill('Zoë <b>'); await p.waitForTimeout(400); await fits(p); await shot(p, '15-sheet'); await p.evaluate(() => { navigator.share = async d => { window.sent = d; }; }); await click(p, 'Just the link'); const named = (await p.evaluate(() => window.sent)).url; assert.ok(named.startsWith(link + '-')); assert.ok(!await p.locator('#sheet').isVisible());
  const q = await open(b, named); await q.getByText('This flower is for you').waitFor(); assert.equal(await q.locator('#theirName').textContent(), 'From Zoë <b>'); assert.equal(new URL(q.url()).hash, ''); await q.waitForTimeout(900); await fits(q); await shot(q, '5-for-you'); assert.equal((await saved(q)).pending.g, (await saved(p)).nodes[1].g);
  await q.reload(); await q.getByText('This flower is for you').waitFor(); await click(q, 'Graft here'); await q.getByText('Share it to show them what it became').waitFor(); await q.waitForTimeout(3000); await fits(q); await shot(q, '6-became'); assert.equal(await q.locator('#kinSay').textContent(), 'Grafted from Zoë <b>’s flower');
  await sprouts(q).nth(2).waitFor(); await q.getByText('Pick one to keep').waitFor(); await q.waitForTimeout(1200); await fits(q); await shot(q, '6-then'); // a new player can grow something right away
  const s = await saved(q); assert.equal(s.nodes.length, 2); assert.equal(s.nodes[1].t, (await saved(p)).nodes[1].g); assert.equal(s.pending, null);
  const back = (await send(q, 'Share flower')).text.split(': ')[1], tab = await open(a, back); await tab.getByText('Tap one of yours to graft onto').waitFor(); await p.getByText('Tap one of yours to graft onto').waitFor();
  await tab.waitForTimeout(2500); await fits(tab); const first = await tab.locator('#mine canvas').evaluate(c => c.toDataURL().length); await tab.touchscreen.tap(...await flowerAt(tab, 680 - 96 - 80, 680 - 96 - 30)); await tab.waitForTimeout(500); assert.notEqual(await tab.locator('#mine canvas').evaluate(c => c.toDataURL().length), first, 'tapping another flower compares it'); await shot(tab, '16-choosing'); await click(tab, 'Not now'); await p.getByRole('button', { name: 'Share tree' }).waitFor(); // tabs keep up with each other
  await click(q, 'Back to tree'); const tree = await send(q, 'Share tree'); assert.equal(tree.files[0][0], 'tree.jpg'); assert.ok(!tree.text.includes('#'));
  const own = await open(b, back); await own.getByText("That's one of your own flowers").waitFor(); const bad = await open(b, link.slice(0, -4)); await bad.getByText("That link didn't work").waitFor();
  const old = await open(b, link.replace('#sent-', '#')); await old.getByText('Tap one of yours to graft onto').waitFor(); assert.equal(await old.locator('#theirName').textContent(), 'Theirs'); await click(old, 'Not now');
  // Without a share menu there's a picture and a link to copy.
  const d = await phone('computer', { viewport: { width: 320, height: 568 }, permissions: ['clipboard-read', 'clipboard-write'] }); await d.addInitScript(() => { Object.defineProperty(navigator, 'share', { value: undefined }); }); const u = await open(d); await key(u, 'Enter'); await click(u, 'Share flower'); await u.waitForTimeout(400); await fits(u); await click(u, 'Just the link'); await u.getByText('Copied').waitFor(); await click(u, 'Picture'); await u.locator('#photo[src]').waitFor(); await u.waitForTimeout(300); await fits(u); await shot(u, '7-no-menu'); await click(u, 'Copy link'); await u.getByRole('button', { name: 'Copied' }).waitFor(); assert.match(await u.evaluate(() => navigator.clipboard.readText()), /#sent-f2/); await click(u, 'Back'); await click(u, 'Back to tree');
}
async function bigTree() {
  const down = Array(24).fill('ArrowDown');
  const p = await open(await phone('big', { viewport: { width: 390, height: 760 }, reducedMotion: 'reduce' }));
  for (let k = 0; k < 7; k++) {
    await click(p, 'Test: get a flower'); await key(p, ...down, ...up(k % 4), 'Enter'); await p.getByText('Share it to show them what it became').waitFor(); await click(p, 'Back to tree');
    for (let i = 0; i < 2; i++) { await key(p, 'ArrowUp', 'Enter'); if (await p.locator('#regrow').isVisible()) await click(p, 'Test: grow again today'); if (await p.locator('#sprouts').isVisible()) await pickOne(p, i); else await click(p, 'Back to tree'); }
  }
  const total = (await saved(p)).nodes.length; assert.ok(total >= 12, `${total} grown`); await p.waitForTimeout(500); await shot(p, '8-big');
  // Hold a branch to light it up, then plant it.
  await key(p, ...down, 'c'); await p.getByText("A tree's first flower can't be cut").waitFor();
  await p.reload(); await p.waitForTimeout(900); const [x, y] = await p.evaluate(async () => { const { openGarden } = await import('./state.js'), { makeTree } = await import('./tree.js'), g = openGarden(localStorage), c = document.querySelector('#tree'), k = document.createElement('canvas'), T = makeTree(k, () => g.nodes); T.resize(c.clientWidth, c.clientHeight, 1); T.reload(); const say = document.querySelector('#say'); T.draw(1, { low: 96, head: say.textContent ? say.offsetTop + say.offsetHeight + 10 : 60 }); const q = T.at(g.leaves()[0]); return [q.x, q.y]; });
  const t = await p.context().newCDPSession(p), touch = (type, ...pts) => t.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  await touch('touchStart', [x, y]); await p.waitForTimeout(650); await touch('touchEnd'); await p.getByText('Plant this branch as its own tree?').waitFor(); await p.waitForTimeout(300); await fits(p); await shot(p, '9-cutting'); await click(p, 'Not now'); assert.equal((await saved(p)).trees.length, 1);
  await key(p, ...up(2), 'c'); await click(p, 'Cut and plant'); await p.getByText('Your cutting has taken root').waitFor(); await p.waitForTimeout(500); await fits(p); await shot(p, '10-planted'); let o = await saved(p); assert.equal(o.trees.length, 2); assert.equal(o.trees.flat().length, total);
  if (o.nodes.length > 1) { await key(p, 'ArrowUp', 'c'); await p.getByText('You can take your next cutting in 7 days').waitFor(); await click(p, 'Not now'); }
  // Pinch all the way out to see the orchard.
  await touch('touchStart', [60, 300], [330, 300]); for (const d of [20, 40, 60, 80]) await touch('touchMove', [60 + d, 300], [330 - d, 300]); await touch('touchEnd'); await p.locator('#orchard').waitFor(); await p.waitForTimeout(400); await fits(p); await shot(p, '11-orchard');
  await p.getByRole('button', { name: /^Tree 1,/ }).click(); assert.equal((await saved(p)).now, 0); await p.setViewportSize({ width: 320, height: 568 }); await p.waitForTimeout(400); await fits(p); await key(p, 'ArrowUp', 'Enter'); await p.waitForTimeout(300); await fits(p); await click(p, 'Back to tree'); await click(p, 'Test: get a flower'); await p.waitForTimeout(300); await fits(p); await shot(p, '12-small');
  await p.reload(); await p.waitForTimeout(500); assert.equal((await saved(p)).trees.flat().length, total);
}
async function gentle() {
  // Opening the tree, or coming back to it, shouldn't jolt it. Frames are stepped by hand, so this doesn't depend on speed.
  const p = await open(await phone('gentle'));
  const r = await p.evaluate(async () => {
    const { openGarden } = await import('./state.js'), { makeTree } = await import('./tree.js'), { stranger } = await import('./genes.js'), d = {}, store = { getItem: k => d[k] ?? null, setItem: (k, v) => { d[k] = v; } };
    const make = g => { const c = document.createElement('canvas'); c.style.cssText = 'position:fixed;inset:0;width:360px;height:680px'; document.body.append(c); const T = makeTree(c, () => g.nodes); T.resize(); return T; };
    const g = openGarden(store), T = make(g);
    for (let i = 0; i < 26; i++) { const l = g.leaves(), n = i % 4 === 3 ? g.nodes[(i * 7) % g.nodes.length] : l[i % l.length]; let k; if (i % 4 === 3) { g.meet(stranger()); k = g.branch(n, T.direction(n, true)); } else k = g.evolve(n, T.direction(n, false)); T.grew([k], 0); }
    g.save(); const h = openGarden(store), U = make(h); U.reload(); let t = 5, was = null;
    // The fastest any node moves, in pixels per frame, over some seconds.
    const fastest = seconds => { let most = 0; for (let i = 0; i < seconds * 60; i++) { U.draw(t += 1 / 60, {}); const now = h.nodes.map(n => U.at(n)); if (was) now.forEach((q, j) => { most = Math.max(most, Math.hypot(q.x - was[j].x, q.y - was[j].y)); }); was = now; } return most; };
    const first = fastest(1.5); fastest(2); const usual = fastest(6); t += 37; const back = fastest(1.5); document.querySelectorAll('body > canvas').forEach(c => c.remove()); return { first, usual, back };
  });
  console.log('fastest movement, px per frame:', Object.entries(r).map(([k, v]) => `${k} ${v.toFixed(2)}`).join(', '));
  assert.ok(r.first < r.usual * 1.5 + .1, 'calm when it opens'); assert.ok(r.back < r.usual * 1.5 + .1, 'calm when you come back');
}
async function sizes() {
  const c = await phone('sizes'), own = await open(c), before = await own.evaluate(() => localStorage.getItem('meeutate-garden-2')), p = await c.newPage();
  for (const n of [50, 400]) { const t = Date.now(); await p.goto(base + '?test=' + n); await p.locator('#sizes [aria-pressed=true]').waitFor(); console.log(`a made-up tree of ${n} was ready in ${Date.now() - t} ms`); await p.waitForTimeout(1000); await shot(p, 'size' + n); }
  await click(p, '50'); await p.getByText('Ready for a cutting').waitFor(); await p.waitForTimeout(500); await fits(p); await key(p, ...up(4), 'Enter'); await p.waitForTimeout(3000); await fits(p); await shot(p, '13-ring');
  assert.equal(await p.evaluate(() => localStorage.getItem('meeutate-garden-2')), before, 'the real garden is untouched');
}
async function plain() {
  const c = await phone('plain', { reducedMotion: 'reduce' }); await c.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return k === 'webgl' ? null : get.call(this, k, ...a); }; });
  const p = await open(c); await p.waitForTimeout(300); await p.touchscreen.tap(...await flowerAt(p)); await sprouts(p).nth(2).waitFor(); await pickOne(p); await p.waitForTimeout(300); assert.ok(await colorful(p) > 20, 'simple flowers are drawn'); await shot(p, '14-plain');
}
try { await Promise.all([growing(), sending(), bigTree(), plain(), gentle(), sizes()]); assert.deepEqual(errors, []); console.log('garden: all checks passed'); }
catch (e) { console.error(e, errors); process.exitCode = 1; } finally { await Promise.all(browsers.map(b => b.close())); server.close(); }
