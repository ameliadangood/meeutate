// Two separate phones grow trees and meet by reading each other's code off the screen.
// Needs Playwright with Chromium already installed. Pass a folder to save screenshots.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright'), jsQR = require('jsqr'), { PNG } = require('pngjs');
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
const fits = async p => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('section:not([hidden])')].every(s => s.scrollHeight <= s.clientHeight + 1)), 'everything fits');
const code = async p => PNG.sync.read(await p.locator('#card').screenshot());
const read = png => { const f = jsQR(new Uint8ClampedArray(png.data), png.width, png.height); assert.ok(f, 'code should be readable'); return f.data; };
// A flower is round, so its top and bottom halves are about as bright.
const whole = async p => { const [a, b] = await p.locator('#big').evaluate(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, h = d.length / 2; let a = 0, b = 0; for (let i = 0; i < d.length; i += 4) { if (i < h) a += d[i + 3]; else b += d[i + 3]; } return [a, b]; }); assert.ok(a > 0 && b > a * .5 && a > b * .5, `the whole flower is drawn (${a}, ${b})`); };
const colorful = p => p.locator('#tree').evaluate(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 40) if (Math.max(d[i], d[i + 1], d[i + 2]) > 150) n++; return n; });

const evolve = async (p, i = 0) => { await click(p, 'Evolve'); await p.locator('#brood button').nth(i).click(); await p.locator('#inside').waitFor(); };
const inPerson = async p => { await click(p, 'Share'); await click(p, 'Meet in person'); };
// Skips the talking by moving the page's clock.
const reveal = async p => { await p.evaluate(() => { const now = Date.now; Date.now = () => now() + 11000; }); await click(p, 'Reveal'); await p.getByText('Now let them scan yours').waitFor(); };
async function meeting() {
  const ben = await open(await phone('ben')); await ben.getByText('This flower is yours').waitFor(); await ben.waitForTimeout(1300); await fits(ben); await shot(ben, '1-start'); await whole(ben);
  for (let i = 0; i < 4; i++) { if (i === 2) { await click(ben, 'Evolve'); await ben.waitForTimeout(700); await fits(ben); await shot(ben, '18-litter'); await click(ben, 'Back'); } await evolve(ben, i % 3); }
  await ben.waitForTimeout(1300); await fits(ben); await shot(ben, '2-evolved');
  await click(ben, 'Back to the tree'); await ben.waitForTimeout(3500); assert.ok(await colorful(ben) > 20, 'the tree is drawn'); await shot(ben, '3-tree');
  await ben.locator('#tree').focus(); await ben.keyboard.press('ArrowUp'); await ben.keyboard.press('Enter'); await ben.waitForTimeout(900); assert.ok(!await ben.locator('#evolve').isVisible(), 'only the end of a branch evolves'); await fits(ben); await shot(ben, '4-ring');
  await inPerson(ben); await ben.waitForTimeout(500); await fits(ben); await shot(ben, '5-share');
  const link = read(await code(ben));
  // Ana is new, and arrives by pointing their phone's own camera at Ben's code.
  const phoneA = await phone('ana'), ana = await open(phoneA, link); await ana.getByText('Their flower', { exact: true }).waitFor(); assert.equal(new URL(ana.url()).hash, '');
  const theirs = (await saved(ana)).pending.g; assert.equal(theirs, (await saved(ben)).nodes[1].g, 'the flower Ben chose to share'); await ana.waitForTimeout(1300); await fits(ana); await shot(ana, '6-theirs');
  await ana.reload(); await click(ana, 'Graft onto yours'); await ana.getByText('Ask them out loud').waitFor(); const began = Date.now(); assert.match(await ana.locator('#question').textContent(), /\?$/);
  assert.ok(await ana.locator('#reveal').isDisabled(), 'time to talk first'); await ana.waitForTimeout(3500); await fits(ana); await shot(ana, '19-asking'); const q = await ana.locator('#question').textContent(); await ana.reload(); await ana.getByText(q).waitFor(); assert.ok(await ana.locator('#reveal').isDisabled(), 'reloading does not skip it');
  await click(ana, 'Reveal'); assert.ok(Date.now() - began > 8500, 'it waited'); await ana.getByText('Now let them scan yours').waitFor(); await ana.waitForTimeout(1300); await fits(ana); await shot(ana, '7-new');
  const s = await saved(ana); assert.equal(s.nodes.length, 2); assert.equal(s.nodes[1].t, theirs); assert.equal(s.pending, null);
  // A second tab on the same phone, choosing a spot on the tree this time.
  const tab = await open(phoneA, link); await click(tab, 'Choose where to graft'); await tab.waitForTimeout(900); await shot(tab, '8-choose');
  await tab.locator('#tree').focus(); await tab.keyboard.press('Enter'); await click(tab, 'Graft here'); await reveal(tab);
  await ana.waitForTimeout(600); await ana.locator('#tree').focus(); await ana.keyboard.press('ArrowUp'); await ana.keyboard.press('Enter'); await evolve(ana); assert.deepEqual((await saved(ana)).nodes.map(n => n.p), [-1, 0, 0, 1], 'neither tab loses growth');
  await ana.waitForTimeout(700); await click(ana, 'Back to the tree'); await click(ana, 'Start over'); await click(ana, 'Lose this tree?'); await ana.getByText('This flower is yours').waitFor(); assert.equal((await saved(ana)).nodes.length, 1);
}
async function camera() {
  // A phone whose camera sees another phone's code.
  const other = await open(await phone('other', { deviceScaleFactor: 2 })); await inPerson(other);
  const png = await code(other), w = 960, h = 720, y = Buffer.alloc(w * h, 150); for (let j = 0; j < Math.min(png.height, h - 100); j++) for (let i = 0; i < png.width; i++) y[(j + 100) * w + i + 200] = png.data[(j * png.width + i) * 4];
  const f = Buffer.concat([Buffer.from('FRAME\n'), y, Buffer.alloc(w * h / 2, 128)]), file = join(await mkdtemp(join(tmpdir(), 'garden-')), 'c.y4m'); await writeFile(file, Buffer.concat([Buffer.from(`YUV4MPEG2 W${w} H${h} F10:1 Ip A1:1 C420jpeg\n`), f, f]));
  const p = await open(await phone('camera', { permissions: ['camera'], args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${file}`] }));
  await inPerson(p); await click(p, 'Scan theirs'); await p.getByText('Their flower', { exact: true }).waitFor(); assert.equal((await saved(p)).pending.g, (await saved(other)).nodes[0].g);
  await click(p, 'Not now'); await p.locator('#inside').waitFor(); assert.equal((await saved(p)).pending, null);
  const no = await open(await phone('no camera')); await inPerson(no); await click(no, 'Scan theirs'); await no.getByText(/camera isn't available/).waitFor(); await fits(no); await click(no, 'Back'); await no.getByText('Let them scan yours').waitFor();
}
async function bigTree() {
  // An older tree, then the smallest screen.
  const context = await phone('big', { viewport: { width: 390, height: 760 }, reducedMotion: 'reduce' }), p = await open(context);
  for (let k = 0; k < 7; k++) {
    if (k) { await click(p, 'Back to the tree'); await p.locator('#tree').focus(); for (let i = 0; i < k % 4; i++) await p.keyboard.press('ArrowUp'); await p.keyboard.press('Enter'); }
    await inPerson(p); await click(p, 'Test with a made-up stranger'); await click(p, 'Graft onto yours'); await reveal(p);
    for (let i = 0; i < 2; i++) await evolve(p, i);
  }
  assert.equal((await saved(p)).nodes.length, 22); await click(p, 'Back to the tree'); await p.waitForTimeout(2500); await shot(p, '9-big');
  // Take a cutting, visit the orchard, and go back to the first tree.
  const pick = async up => { await p.locator('#tree').focus(); for (let i = 0; i < up; i++) await p.keyboard.press('ArrowUp'); await p.keyboard.press('Enter'); };
  await pick(0); assert.ok(!await p.locator('#cutting').isVisible(), "the first flower can't be cut"); await click(p, 'Back to the tree');
  await pick(2); await click(p, 'Take a cutting'); await p.getByText('Plant this branch as its own tree?').waitFor(); await p.waitForTimeout(500); await shot(p, '13-cutting'); await click(p, 'Not now'); assert.equal((await saved(p)).trees.length, 1);
  await pick(2); await click(p, 'Take a cutting'); await click(p, 'Cut and plant'); await p.getByText('Your cutting has taken root').waitFor(); await p.waitForTimeout(700); await shot(p, '14-planted');
  let o = await saved(p); assert.equal(o.trees.length, 2); assert.equal(o.trees[0].length + o.trees[1].length, 22);
  await pick(0); await p.waitForTimeout(300); await shot(p, '15-stock'); await click(p, 'Back to the tree');
  await pick(1); await click(p, 'Take a cutting'); await p.getByText('You can take your next cutting in 7 days').waitFor(); await click(p, 'Test: cut anyway'); await p.getByText('Your cutting has taken root').waitFor(); assert.equal((await saved(p)).trees.length, 3);
  await click(p, 'Orchard'); await p.waitForTimeout(500); await fits(p); await shot(p, '16-orchard'); await p.getByRole('button', { name: /^Tree 1,/ }).click(); await p.waitForTimeout(500); o = await saved(p); assert.equal(o.now, 0); await shot(p, '17-first'); const whole22 = o.trees.flat().length;
  await p.setViewportSize({ width: 320, height: 568 }); await p.locator('#tree').focus(); await p.keyboard.press('ArrowUp'); await p.keyboard.press('Enter'); await p.waitForTimeout(300); await fits(p); await inPerson(p); await p.waitForTimeout(300); await fits(p); await shot(p, '10-small');
  await click(p, 'Test with a made-up stranger'); await p.waitForTimeout(300); await fits(p); await shot(p, '11-small-theirs'); await click(p, 'Graft onto yours'); await p.waitForTimeout(300); await fits(p); await click(p, 'Not now'); await p.getByRole('button', { name: 'Start over' }).waitFor();
  await p.reload(); await p.waitForTimeout(800); assert.equal((await saved(p)).trees.flat().length, whole22);
}
async function sending() {
  // Sending a flower as a link, from one phone to a new one and back again.
  const share = c => c.addInitScript(() => { navigator.canShare = () => true; navigator.share = async d => { window.sent = { text: d.text, files: await Promise.all((d.files ?? []).map(async f => { const i = await createImageBitmap(f); return [f.name, f.type, i.width, i.height, f.size]; })) }; }; });
  const send = async p => { await p.locator('#photo[src]').waitFor(); await click(p, 'Send'); await p.waitForFunction(() => window.sent); const s = await p.evaluate(() => { const s = window.sent; window.sent = null; return s; }); assert.deepEqual(s.files[0].slice(1, 4), ['image/jpeg', 1080, 1350]); assert.ok(s.files[0][4] > 25000, 'the picture has something in it'); return s; };
  const a = await phone('sender', { permissions: ['clipboard-read', 'clipboard-write'] }), b = await phone('friend'); await share(a); await share(b);
  const p = await open(a); for (let i = 0; i < 3; i++) await evolve(p, i); await click(p, 'Share'); const one = await send(p), link = one.text.split(': ')[1]; assert.equal(one.files[0][0], 'flower.jpg'); await fits(p); await shot(p, '20-send');
  await click(p, 'Copy link'); await p.getByText('Copied').waitFor(); assert.equal(await p.evaluate(() => navigator.clipboard.readText()), link);
  const q = await open(b, link); await q.getByText('This flower is for you').waitFor(); await q.waitForTimeout(1200); await fits(q); await shot(q, '21-for-you'); assert.equal((await saved(q)).pending.g, (await saved(p)).nodes[3].g);
  await click(q, 'Graft onto yours'); await q.getByText('Something to ask them').waitFor(); await q.reload(); await click(q, 'Reveal'); await q.getByText('Share it to show them what it became').waitFor(); await q.waitForTimeout(1200); await fits(q); await shot(q, '22-became');
  await click(q, 'Share'); const back = (await send(q)).text.split(': ')[1], tab = await open(a, back); await tab.getByText('A flower for you').waitFor(); await click(tab, 'Not now');
  await click(q, 'Back'); await click(q, 'Back to the tree'); await click(q, 'Share tree'); const tree = await send(q); assert.equal(tree.files[0][0], 'tree.jpg'); assert.ok(!tree.text.includes('#')); assert.ok(!await q.locator('#inPerson').isVisible());
  const own = await open(b, back); await own.getByText("That's one of your own flowers").waitFor(); const bad = await open(b, link.slice(0, -4)); await bad.getByText("That link didn't work").waitFor();
  const t = await phone('tree picture', { viewport: { width: 320, height: 568 } }), u = await t.newPage(); await u.goto(base + '?test=25'); await u.waitForTimeout(500); await u.evaluate(() => document.querySelector('#showTree').click()); await u.locator('#photo[src]').waitFor(); await u.waitForTimeout(300); await fits(u); await shot(u, '23-tree-picture');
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
  for (const n of [50, 400]) {
    const t = Date.now(); await p.goto(base + '?test=' + n); await p.locator('#sizes [aria-pressed=true]').waitFor(); console.log(`a made-up tree of ${n} was ready in ${Date.now() - t} ms`); await p.waitForTimeout(1200); await shot(p, 'size' + n);
  }
  await click(p, '50'); await p.getByText('This tree is ready for a cutting').waitFor(); for (const k of [5, 10, 25]) { await click(p, String(k)); await p.waitForTimeout(900); await shot(p, 'size' + k); }
  await click(p, '100'); await p.waitForTimeout(1500); await shot(p, 'size100');
  await p.locator('#tree').focus(); await p.keyboard.press('ArrowUp'); await p.keyboard.press('Enter'); await inPerson(p); assert.ok(read(await code(p)).startsWith(base + '#f2'), 'codes lead to the real garden');
  await click(p, 'Back'); await click(p, 'Take a cutting'); await click(p, 'Cut and plant'); await p.getByText('Your cutting has taken root').waitFor(); await click(p, 'Orchard'); await fits(p);
  assert.equal(await p.evaluate(() => localStorage.getItem('meeutate-garden-2')), before, 'the real garden is untouched');
}
async function plain() {
  const c = await phone('plain', { reducedMotion: 'reduce' }); await c.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return k === 'webgl' ? null : get.call(this, k, ...a); }; });
  const p = await open(c); await evolve(p); await p.waitForTimeout(400); await click(p, 'Back to the tree'); await p.waitForTimeout(400); assert.ok(await colorful(p) > 20, 'simple flowers are drawn'); await shot(p, '12-plain');
  await p.touchscreen.tap(...await p.evaluate(() => { const c = document.querySelector('#tree'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height), k = c.width / c.clientWidth; let x = 0, y = 0, n = 0; for (let i = 0; i < d.data.length; i += 4) if (Math.max(d.data[i], d.data[i + 1], d.data[i + 2]) > 190) { x += i / 4 % c.width; y += Math.floor(i / 4 / c.width); n++; } return [x / n / k, y / n / k]; }));
  await p.locator('#inside').waitFor(); await inPerson(p); await p.getByText('Let them scan yours').waitFor();
}
try { await Promise.all([meeting(), camera(), bigTree(), plain(), gentle(), sizes(), sending()]); assert.deepEqual(errors, []); console.log('garden: all checks passed'); }
catch (e) { console.error(e, errors); process.exitCode = 1; } finally { await Promise.all(browsers.map(b => b.close())); server.close(); }
