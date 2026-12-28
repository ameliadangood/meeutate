// Separate phones grow trees and solve puzzles together.
// Needs Playwright with Chromium already installed. Pass a folder to save screenshots.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { openGarden } from '../web/garden/state.js';
import { fill, memory } from '../web/garden/sample.js';
import { encode } from '../web/garden/genes.js';
import { same } from '../web/garden/rules.js';
import * as puzzle from '../web/garden/puzzle.js';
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
  const context = await b.newContext({ viewport: { width: 360, height: 680 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce', ...options }); context.setDefaultTimeout(+process.env.WAIT || 30000);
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
  const round = (a, b) => ['stage', 'flower'].includes(a) && b === 'flower', out = [], sheet = !document.querySelector('#sheet').hidden, seen = [...document.querySelectorAll('main > button, #foot > :not(#bar), #bar button, #sizes, #brood button, #sheet > div > *, #board > *, #stage .f, #over > *, #list > *')].filter(e => e.getClientRects().length && (!sheet || e.closest('#sheet')) && (!!e.closest('section') === !!document.querySelector('section:not([hidden])') || sheet) && (document.querySelector('#over').hidden || e.closest('#over'))).map(e => [e.id || (e.classList.contains('f') ? 'flower' : 'choice'), e.getBoundingClientRect()]);
  if (document.documentElement.scrollWidth > innerWidth) out.push('too wide'); for (const x of document.querySelectorAll('section:not([hidden])')) if (x.scrollHeight > x.clientHeight + 1) out.push('scrolls');
  seen.forEach(([a, r], i) => { if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(`${a} is off screen`); seen.slice(i + 1).forEach(([b, q]) => { if (!round(a, b) && r.left < q.right - 3 && q.left < r.right - 3 && r.top < q.bottom - 3 && q.top < r.bottom - 3) out.push(`${a} overlaps ${b}`); }); }); return out;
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
  await click(p, 'Start over'); await click(p, 'Lose this tree?'); await says(p, 'This flower is yours. Tap it.'); assert.equal((await saved(p)).nodes.length, 1);
}
// Keeps an offspring that wins, or one that doesn't. When there's no winner, the saved litter is given one.
async function keepOne(p, win) {
  const find = () => p.evaluate(async k => { const { decode } = await import('./genes.js'), { same } = await import('./rules.js'), s = JSON.parse(localStorage.getItem(k)), q = s.puzzles.at(-1), f = x => ({ g: decode(x.g), v: x.v }); return q.kids.map(x => same(f(x), f(q.target))); }, KEY); let l = await find();
  if (win && !l.includes(true)) { await p.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)), q = s.puzzles.at(-1); q.kids[0] = { g: q.target.g, v: q.target.v }; localStorage.setItem(k, JSON.stringify(s)); }, KEY); await p.reload(); await click(p, 'Your turn in a puzzle'); l = await find(); }
  await p.locator('#stage .f').nth(l.indexOf(win)).click(); await click(p, 'Keep it');
}
async function together() {
  const a = await phone('ana'), b = await phone('ben'); await share(a); await share(b); const p = await open(a); await key(p, 'Enter');
  const one = await send(p, 'Invite a friend', 'Picture', 'Ana'); assert.deepEqual(one.files[0].slice(0, 4), ['flower.jpg', 'image/jpeg', 1080, 1350]); assert.ok(one.files[0][4] > 25000, 'the picture has something in it'); await says(p, 'When they play their turn'); await fits(p);
  // The friend is new, so their only flower answers it. They look away in the middle of the turn, and the same litter is there after.
  const q = await open(b, one.link); await says(q, 'Ana sent you a flower'); assert.equal(new URL(q.url()).hash, ''); await fits(q); await q.waitForTimeout(400); await shot(q, '4-invited');
  await q.locator('#own .f').first().click(); await fits(q); await click(q, 'Mate these two'); await says(q, 'Keep one'); await fits(q); await q.waitForTimeout(500); await shot(q, '5-litter');
  const kids = async () => (await saved(q)).puzzles[0].kids?.map(k => k.g), six = await kids(); assert.equal(six.length, 6); await q.reload(); await click(q, 'Your turn in a puzzle'); await says(q, 'Keep one'); assert.deepEqual(await kids(), six);
  await keepOne(q, false); await says(q, 'Put one forward for Ana'); await q.locator('#stage .f').last().click(); await fits(q); await q.waitForTimeout(300); await shot(q, '6-forward'); await click(q, 'Put it forward');
  // Tapping another flower now is only a closer look, so the one going to Ana stays in view.
  const going = (await saved(q)).puzzles[0].forward; await q.locator('#stage .f:not(.from)').first().click(); await q.locator('#from').getByText('Put forward').waitFor(); await button(q, 'This one').waitFor(); await fits(q); assert.equal((await saved(q)).puzzles[0].forward, going);
  // Backing out of the sheet doesn't count as sending. The nickname is only asked for once.
  await click(q, 'Send it to Ana'); await q.locator('#nick').waitFor(); await fits(q); await q.keyboard.press('Escape'); assert.equal((await saved(q)).puzzles[0].stage, 'send'); await click(q, 'Send it to Ana'); await q.locator('#nick').fill('Ben'); await click(q, 'Send the link');
  await q.waitForFunction(() => window.sent); let link = await q.evaluate(() => { const s = window.sent.text; window.sent = null; return s; }); assert.ok(link.split('#')[1].length < 160); await says(q, 'Waiting for Ana'); await fits(q);
  const p2 = await open(a, link); await says(p2, 'Choose a mate for the ringed flower'); await p.waitForFunction(() => document.querySelector('#games').textContent === 'Your turn in a puzzle', null, { timeout: 5000 }); await p2.waitForTimeout(400); await shot(p2, '7-turn');
  await p2.locator('#stage .f.from').click(); await says(p2, 'Choose its mate'); await p2.locator('#stage .f:not(.from)').first().click(); await fits(p2); await click(p2, 'Mate these two'); await keepOne(p2, true); await says(p2, 'You grew it together in 2 tries'); await fits(p2); await p2.waitForTimeout(400); await shot(p2, '8-won');
  const kid = await newest(p2); assert.equal(kid.owed, true); assert.equal(kid.parent, 0); await click(p2, 'Your tree'); await p2.goto(link); await says(p2, 'Ben doesn’t have this one yet'); await fits(p2);
  link = (await send(p2, 'Send it to Ben', 'Just the link')).link; await says(p2, 'It joins their tree when they open it.'); await q.goto(link); await says(q, 'You grew it together in 2 tries'); await fits(q); const same = await newest(q); assert.equal(same.g, kid.g); assert.equal(same.mate.name, 'Ana'); assert.equal(same.parent, 0); await click(q, 'See your tree'); await fits(q);
  await q.goto(link); await says(q, 'You already made this one together'); await p2.goto(one.link); await says(p2, 'That’s your own flower'); await p2.goto(base + '#i1nope'); await says(p2, 'That link didn’t work'); await fits(p2); assert.equal((await saved(p2)).count, 2);
  const tree = await send(p2, 'Share tree'); assert.equal(tree.files[0][0], 'tree.jpg'); assert.equal(tree.link, base);
}
// A full tree that grows the target has ten flowers, since a win doesn't prune. It has to open from a link too.
async function crowded() {
  const kept = memory(), a = openGarden(kept), b = openGarden(memory()); for (const g of [a, b]) fill(g, 20); a.name = 'Ana'; b.name = 'Ben';
  const { at, first, graft, keep, pool } = puzzle, unused = (g, p) => g.bag(p).find(f => !p.used.includes(encode(f.g))); let q = b.receive(a.invite(a.nodes[0])).p; q.root = b.nodes[0]; first(q, b.nodes[0]); keep(q, q.kids.findIndex(k => !same(k, q.target))); puzzle.put(q, pool(q)[0]); b.played(q);
  let p = a.receive(b.turnLink(q)).p; for (let mine = true; pool(p).length < 9; mine = !mine) { const [g, x, h] = mine ? [a, p, b] : [b, q, a]; graft(x, unused(g, x)); g.played(x); h.receive(g.turnLink(x)); }
  if (q.stage !== 'mate') { puzzle.mate(p, pool(p).find(n => n.i !== p.forward)); keep(p, p.kids.findIndex(k => !same(k, p.target))); puzzle.prune(p, pool(p).find(n => !puzzle.kept(p, n))); puzzle.put(p, pool(p)[0]); a.played(p); b.receive(a.turnLink(p)); }
  p.stage = 'sent'; a.save(); puzzle.mate(q, pool(q).find(n => n !== at(q, q.forward))); q.kids[0] = { g: q.target.g, v: q.target.v }; keep(q, 0); b.played(q); assert.equal(pool(q).length, 10);
  const c = await phone('crowded'), t = await open(c); await t.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, kept.getItem(KEY)]); await t.goto('about:blank'); await t.goto(`${base}#${b.turnLink(q)}`);
  await says(t, 'You grew it'); await fits(t); await t.waitForFunction(() => [...document.querySelectorAll('#over canvas')].filter(c => c.done).length === 2); await shot(t, '14-crowded'); assert.equal((await newest(t)).g, encode(b.nodes[0].g)); await click(t, 'See your tree'); await fits(t);
}
async function copying() { // without a share menu
  const c = await phone('copy', { permissions: ['clipboard-read', 'clipboard-write'] }); await c.addInitScript(() => { navigator.share = undefined; }); const p = await open(c); await key(p, 'Enter'); await click(p, 'Invite a friend'); await click(p, 'Just the link'); await click(p, 'Copied');
  const link = await p.evaluate(() => navigator.clipboard.readText()); assert.match(link, /#i2/); await p.keyboard.press('Escape'); await click(p, 'Invite a friend'); await click(p, 'Picture'); await click(p, 'Copy link'); await click(p, 'Copied'); await fits(p); assert.equal(await p.evaluate(() => navigator.clipboard.readText()), link); await click(p, 'Back'); await says(p, 'Your first flower');
}
async function motion() { // with animation on, a made-up tree and its families, without touching the real one
  const c = await phone('motion', { reducedMotion: 'no-preference' }), p = await open(c), before = await p.evaluate(k => localStorage.getItem(k), KEY); await p.goto(base + '?test=50'); await p.waitForTimeout(1500); await fits(p); await shot(p, '7-tree');
  await p.touchscreen.tap(180, 150); await button(p, 'Invite a friend').waitFor(); await p.waitForTimeout(6000); await fits(p); await shot(p, '8-family'); await key(p, 'ArrowDown'); await p.waitForTimeout(3000); await shot(p, '9-parent'); await click(p, 'Back');
  // Testing plays both sides, handing each turn to the other tree. A graft is a whole turn.
  await click(p, 'Test: an invitation'); await says(p, 'Terry sent you a flower'); await p.waitForTimeout(1500); await fits(p); await shot(p, '10-invited'); await p.locator('#own').click({ position: { x: 180, y: 60 } }); await click(p, 'Mate these two'); await p.locator('#stage .f').first().click(); await click(p, 'Keep it');
  if (await button(p, 'Put it forward').isVisible()) { await p.locator('#stage .f').last().click(); await click(p, 'Put it forward'); await click(p, 'Send it to Terry'); await says(p, 'Choose a mate for the ringed flower'); await click(p, 'Test: show hints'); await p.waitForTimeout(1200); await fits(p); await shot(p, '10-hints');
    for (let i = 0; i < 8; i++) { const them = i % 2 ? 'Terry' : 'Wren'; await click(p, 'Graft instead'); await says(p, 'It’s your whole turn'); if (!i) { await fits(p); await p.waitForTimeout(900); await shot(p, '10-graft'); } await p.locator('#own .f:not(.used)').first().click(); await click(p, 'Graft it'); if (await button(p, 'Prune it').isVisible()) { for (const f of await p.locator('#stage .f').all()) { await f.click(); if (await button(p, 'Prune it').isEnabled()) break; } await fits(p); if (i === 6) await shot(p, '10-prune'); await click(p, 'Prune it'); } await says(p, 'Grafted.'); await click(p, `Send it to ${them}`); await says(p, `${i % 2 ? 'Wren' : 'Terry'} grafted the ringed flower`); }
    await p.waitForTimeout(1200); await fits(p); await shot(p, '10-full'); await click(p, 'Later'); } else await p.keyboard.press('Escape').then(() => click(p, 'Your tree'));
  await click(p, '100'); await p.waitForTimeout(500); await key(p, 'Enter'); for (let i = 0; i < 40; i++) await p.keyboard.press('ArrowDown'); await p.getByText(/No longer on your tree|Your first flower/).waitFor(); await fits(p); assert.ok(await button(p, 'Invite a friend').isVisible(), 'a lost ancestor can still play');
  await click(p, 'Test: grow again today'); await p.locator('#brood button').first().click(); await button(p, 'Share tree').waitFor(); for (let i = 0; i < 2; i++) { await click(p, 'Test: an invitation'); await says(p, 'Terry sent you a flower'); await click(p, 'Later'); } await click(p, 'Your turn in 2 puzzles'); await p.waitForTimeout(600); await fits(p); await shot(p, '12-list'); await click(p, 'Back');
  assert.equal(await p.evaluate(k => localStorage.getItem(k), KEY), before, 'the real garden is untouched');
}
async function plain() { // no WebGL, and a small phone
  const c = await phone('plain', { viewport: { width: 320, height: 560 } }); await c.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, ...a) { return k === 'webgl' ? null : get.call(this, k, ...a); }; });
  const p = await open(c); await p.goto(base + '?test=25'); await p.waitForTimeout(300); assert.ok(await colorful(p) > 20); await fits(p); await key(p, 'Enter'); await fits(p); await p.waitForTimeout(300); await shot(p, '11-small'); await p.locator('#alone, #regrow').filter({ visible: true }).click(); await fits(p); await click(p, 'Back'); await click(p, 'Back'); await click(p, 'Test: an invitation'); await p.locator('#own').click({ position: { x: 160, y: 40 } }); await fits(p); await click(p, 'Mate these two'); await fits(p); await p.waitForTimeout(400); await shot(p, '13-small');
}
let failed = false; const guard = setTimeout(() => { console.error('took too long'); process.exit(1); }, 110000);
try { await Promise.all([alone(), together(), crowded(), copying(), motion(), plain()]); assert.deepEqual(errors, []); console.log('garden: all checks passed'); }
catch (e) { console.error(e, errors); failed = true; } finally { clearTimeout(guard); await Promise.all(browsers.map(b => b.close())); server.close(); process.exitCode = failed ? 1 : 0; }
