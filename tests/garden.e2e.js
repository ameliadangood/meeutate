// Separate phones grow trees and make flowers together.
// Needs Playwright with Chromium already installed. Pass a folder to save screenshots.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = new URL('../web/', import.meta.url).pathname, shots = process.argv[2], TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer(async (req, res) => {
  try { const path = normalize(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'), data = await readFile(join(root, path)); res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'text/plain' }).end(data); } catch { res.writeHead(404).end(); }
}).listen(0);
await new Promise(r => server.once('listening', r));
const base = `http://localhost:${server.address().port}/garden/`, KEY = 'meeutate-garden-3', errors = [], browsers = [];
async function phone(name, options = {}) {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }); browsers.push(b);
  const context = await b.newContext({ viewport: { width: 360, height: 680 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', ...options }); context.setDefaultTimeout(30000);
  context.on('page', p => { p.on('pageerror', e => errors.push(`${name}: ${e.message}`)); p.on('console', m => ['error', 'warning'].includes(m.type()) && !/GL Driver|GPU stall|willReadFrequently/.test(m.text()) && errors.push(`${name}: ${m.text()}`)); p.on('request', r => { if (!r.url().startsWith(new URL('/', base)) && !/^(data|blob):/.test(r.url())) errors.push(`${name}: outside request ${r.url()}`); }); });
  return context;
}
const open = async (context, url = base) => { const p = await context.newPage(); await p.goto(url); await p.waitForFunction(k => localStorage.getItem(k), KEY); return p; };
const saved = p => p.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY), newest = async p => (await saved(p)).nodes.at(-1);
const button = (p, name) => p.getByRole('button', { name, exact: true }), click = (p, name) => button(p, name).click(), says = (p, text) => p.getByText(text).waitFor();
const shot = async (p, name) => { if (shots) await p.screenshot({ path: join(shots, `g-${name}.png`) }); };
const key = async (p, ...keys) => { await p.locator('#tree').focus(); for (const k of keys) await p.keyboard.press(k); };
// Nothing runs off the screen, and no two controls overlap.
const fits = async p => assert.deepEqual(await p.evaluate(() => {
  const out = [], sheet = !document.querySelector('#sheet').hidden, seen = [...document.querySelectorAll('main > button, #foot > :not(#bar), #bar button, .card, #sizes, #brood button, #sheet > div > *')].filter(e => e.getClientRects().length && (!sheet || e.closest('#sheet'))).map(e => [e.id || 'choice', e.getBoundingClientRect()]);
  if (document.documentElement.scrollWidth > innerWidth) out.push('too wide'); for (const x of document.querySelectorAll('section:not([hidden])')) if (x.scrollHeight > x.clientHeight + 1) out.push('scrolls');
  seen.forEach(([a, r], i) => { if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(`${a} is off screen`); seen.slice(i + 1).forEach(([b, q]) => { if (r.left < q.right - 3 && q.left < r.right - 3 && r.top < q.bottom - 3 && q.top < r.bottom - 3) out.push(`${a} overlaps ${b}`); }); }); return out;
}), []);
const colorful = p => p.locator('#tree').evaluate(c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 40) if (Math.max(d[i], d[i + 1], d[i + 2]) > 150) n++; return n; });
const later = (p, days) => p.evaluate(ms => { const D = Date, now = D.now; window.Date = class extends D { constructor(...x) { super(...(x.length ? x : [now() + ms])); } static now() { return now() + ms; } }; }, days * 864e5);
const share = c => c.addInitScript(() => { navigator.canShare = () => true; navigator.share = async d => { window.sent = { text: d.text ?? d.url, files: await Promise.all((d.files ?? []).map(async f => { const i = await createImageBitmap(f); return [f.name, f.type, i.width, i.height, f.size]; })) }; }; });
const send = async (p, name, how, as) => { await click(p, name); if (as) await p.locator('#nick').fill(as); if (how) { await fits(p); await click(p, how); } await p.waitForFunction(() => window.sent); const s = await p.evaluate(() => { const s = window.sent; window.sent = null; return s; }); return { ...s, link: s.text.slice(s.text.indexOf('http')) }; };

async function alone() {
  const p = await open(await phone('alone')); await says(p, 'This flower is yours. Tap it.'); await p.waitForTimeout(300); await fits(p); assert.ok(await colorful(p) > 20); await shot(p, '1-start');
  await p.touchscreen.tap(180, 150); await says(p, 'Your first flower'); await fits(p); await click(p, 'Grow alone'); const choices = p.locator('#brood button'); await choices.nth(2).waitFor(); await fits(p); await p.waitForTimeout(300); await shot(p, '2-choose');
  const three = (await newest(p)).brood.kids.map(k => k.g); await click(p, 'Back'); await click(p, 'Grow alone'); assert.deepEqual((await newest(p)).brood.kids.map(k => k.g), three); await choices.nth(1).click(); assert.equal((await newest(p)).g, three[1]);
  await p.reload(); await p.touchscreen.tap(180, 150); await button(p, 'Test: grow again today').waitFor(); assert.equal(await button(p, 'Grow alone').isVisible(), false, 'reloading does not help'); await fits(p); await p.keyboard.press('Escape');
  await later(p, 1); await key(p, 'ArrowDown', 'ArrowDown', 'Enter'); await says(p, 'Your first flower'); await click(p, 'Grow alone'); await choices.first().click(); assert.equal((await newest(p)).parent, 0, 'an older flower can grow too');
  await click(p, 'Test: a friend’s flower'); await says(p, 'Tap one of yours to make a new flower together.'); await fits(p); await p.waitForTimeout(300); await shot(p, '3-guest'); await click(p, 'Not now'); assert.equal((await saved(p)).guest, null);
  await click(p, 'Test: a friend’s flower'); await key(p, 'Enter'); await fits(p); await p.waitForTimeout(300); await shot(p, '3-side'); await click(p, 'Mate these two'); await says(p, 'You made this together'); assert.ok((await newest(p)).mate);
  await click(p, 'Start over'); await click(p, 'Lose this tree?'); await says(p, 'This flower is yours. Tap it.'); assert.equal((await saved(p)).nodes.length, 1);
}
async function together() {
  const a = await phone('ana'), b = await phone('ben'); await share(a); await share(b); const p = await open(a); await key(p, 'Enter');
  const one = await send(p, 'Invite a friend', 'Send link', 'Ana'); assert.deepEqual(one.files, [], 'no picture, so no app can drop the link'); assert.match(one.text, /^Mate this with one of your flowers: http.*#i1/); await says(p, 'When they send one back'); await fits(p);
  // The friend is new. They mate it with their first flower, and look away before sending it back.
  const q = await open(b, one.link); await says(q, 'From Ana. Tap one of yours'); assert.equal(new URL(q.url()).hash, ''); await q.reload(); await says(q, 'From Ana.'); await fits(q); await q.waitForTimeout(300); await shot(q, '4-invited');
  await key(q, 'Enter'); await click(q, 'Mate these two'); await says(q, 'Send it back, so it joins Ana’s tree too'); await fits(q); await q.waitForTimeout(500); await shot(q, '5-made'); const kid = await newest(q);
  await click(q, 'Back'); await q.reload(); await q.goto(one.link); await says(q, 'Ana doesn’t have this one yet'); assert.equal((await saved(q)).count, 2, 'opening it again finds what they made');
  const two = await send(q, 'Send it back to Ana', 'Send link', 'Ben'); assert.deepEqual(two.files, []); assert.match(two.text, /#r1/); await says(q, 'It joins their tree when they open it.'); assert.equal(await button(q, 'Send it back to Ana').isVisible(), false);
  const p2 = await open(a, two.link); await says(p2, 'You and Ben made this'); const same = await newest(p2); assert.equal(same.g, kid.g); assert.equal(same.v, kid.v); assert.equal(same.mate.name, 'Ben'); assert.equal(same.parent, 0);
  await p.waitForFunction(() => document.querySelector('#say').textContent === 'Tap a flower to look closer', null, { timeout: 5000 }); await p2.waitForTimeout(300); await shot(p2, '6-both');
  await p2.goto(two.link); await says(p2, 'You already made this one together'); await fits(p2); await p2.goto(one.link); await says(p2, 'That’s your own flower'); await p2.goto(base + '#i1nope'); await says(p2, 'That link didn’t work'); await fits(p2); assert.equal((await saved(p2)).count, 2);
  const tree = await send(p2, 'Share tree'); assert.deepEqual(tree.files[0].slice(0, 4), ['tree.jpg', 'image/jpeg', 1080, 1350]); assert.ok(tree.files[0][4] > 25000, 'the picture has something in it'); assert.equal(tree.link, base);
}
async function copying() { // without a share menu
  const c = await phone('copy', { permissions: ['clipboard-read', 'clipboard-write'] }); await c.addInitScript(() => { navigator.share = undefined; }); const p = await open(c); await key(p, 'Enter'); await click(p, 'Invite a friend'); await click(p, 'Copy link'); await fits(p); await shot(p, '13-sheet'); await click(p, 'Copied');
  const link = await p.evaluate(() => navigator.clipboard.readText()); assert.match(link, /#i1/); await p.keyboard.press('Escape'); await says(p, 'Your first flower'); await click(p, 'Back'); await click(p, 'Share tree'); await click(p, 'Copy link'); await button(p, 'Copied').waitFor(); await fits(p); assert.equal(await p.evaluate(() => navigator.clipboard.readText()), base); await click(p, 'Back'); await button(p, 'Share tree').waitFor();
}
async function motion() { // with animation on, a made-up tree and its families, without touching the real one
  const c = await phone('motion', { reducedMotion: 'no-preference' }), p = await open(c), before = await p.evaluate(k => localStorage.getItem(k), KEY); await p.goto(base + '?test=50'); await p.waitForTimeout(1500); await fits(p); await shot(p, '7-tree');
  await p.touchscreen.tap(180, 150); await button(p, 'Invite a friend').waitFor(); await p.waitForTimeout(6000); await fits(p); await shot(p, '8-family'); await key(p, 'ArrowDown'); await p.waitForTimeout(3000); await shot(p, '9-parent'); await click(p, 'Back');
  await click(p, 'Test: a friend’s flower'); await key(p, 'Enter'); await click(p, 'Mate these two'); await p.waitForTimeout(1500); await shot(p, '10-pair'); await says(p, 'You made this together'); await click(p, '100'); await p.waitForTimeout(500); await key(p, 'Enter'); for (let i = 0; i < 40; i++) await p.keyboard.press('ArrowDown'); await p.getByText(/No longer on your tree|Your first flower/).waitFor(); await fits(p); assert.ok(await button(p, 'Invite a friend').isVisible(), 'a lost ancestor can still play');
  await click(p, 'Test: grow again today'); await p.locator('#brood button').first().click(); await button(p, 'Share tree').waitFor(); await click(p, 'Test: a friend’s flower'); await key(p, 'Enter'); await p.waitForTimeout(2500); await fits(p); await shot(p, '12-side');
  assert.equal(await p.evaluate(k => localStorage.getItem(k), KEY), before, 'the real garden is untouched');
}
async function plain() { // no WebGL, and a small phone
  const c = await phone('plain', { viewport: { width: 320, height: 560 } }); await c.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return k === 'webgl' ? null : get.call(this, k, ...a); }; });
  const p = await open(c); await p.goto(base + '?test=25'); await p.waitForTimeout(300); assert.ok(await colorful(p) > 20); await fits(p); await key(p, 'Enter'); await fits(p); await p.waitForTimeout(300); await shot(p, '11-small'); await click(p, 'Grow alone').catch(() => click(p, 'Test: grow again today')); await fits(p);
}
let failed = false; const guard = setTimeout(() => { console.error('took too long'); process.exit(1); }, 110000);
try { await Promise.all([alone(), together(), copying(), motion(), plain()]); assert.deepEqual(errors, []); console.log('garden: all checks passed'); }
catch (e) { console.error(e, errors); failed = true; } finally { clearTimeout(guard); await Promise.all(browsers.map(b => b.close())); server.close(); process.exitCode = failed ? 1 : 0; }
