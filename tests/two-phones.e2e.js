// Two separate browsers meet by reading each other's QR code off the screen.
// Needs Playwright with Chromium already installed. Pass a folder to save screenshots.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright'), jsQR = require('jsqr'), { PNG } = require('pngjs');

const root = new URL('../web/', import.meta.url).pathname, shots = process.argv[2];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer(async (req, res) => {
  try {
    const path = normalize(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html');
    const data = await readFile(join(root, path));
    res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'text/plain' }).end(data);
  } catch { res.writeHead(404).end(); }
}).listen(0);
await new Promise(r => server.once('listening', r));
const base = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch(), errors = [];

async function phone(name, options = {}, from = browser) {
  const context = await from.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, ...options });
  context.setDefaultTimeout(12000);
  context.on('page', p => {
    p.on('pageerror', e => errors.push(`${name}: ${e.message}`));
    p.on('console', m => m.type() === 'error' && errors.push(`${name}: ${m.text()}`));
    p.on('request', r => { if (!r.url().startsWith(base) && !r.url().startsWith('data:')) errors.push(`${name}: outside request ${r.url()}`); });
  });
  return context;
}
const open = async (context, url = base) => { const p = await context.newPage(); await p.goto(url); await p.waitForSelector('.creature, .prompt'); return p; };
// A camera video that shows this screenshot of a code, off-center on a grey background.
async function filmCode(page, file) {
  const png = PNG.sync.read(await page.locator('.qr').screenshot()), w = 960, h = 720, y = Buffer.alloc(w * h, 150);
  for (let j = 0; j < png.height; j++) for (let i = 0; i < png.width; i++) y[(j + 100) * w + i + 200] = png.data[(j * png.width + i) * 4];
  const frame = Buffer.concat([Buffer.from('FRAME\n'), y, Buffer.alloc(w * h / 2, 128)]);
  await writeFile(file, Buffer.concat([Buffer.from(`YUV4MPEG2 W${w} H${h} F10:1 Ip A1:1 C420jpeg\n`), frame, frame]));
}
async function scan(page) {
  const png = PNG.sync.read(await page.locator('.qr').screenshot());
  const found = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  assert.ok(found, 'QR code should be readable');
  return found.data;
}
const shot = async (page, name) => { if (shots) await page.screenshot({ path: join(shots, name + '.png'), fullPage: true }); };
const fits = async page => assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('meeutate-3')));
const click = (page, name) => page.getByRole('button', { name, exact: true }).click();

try {
  const ana = await phone('ana'), ben = await phone('ben', { colorScheme: 'dark', permissions: ['clipboard-read', 'clipboard-write'] });
  const benHome = await open(ben), benBefore = await saved(benHome);
  await fits(benHome); await shot(benHome, '1-home');
  await click(benHome, 'Copy emoji');
  assert.equal(await benHome.evaluate(() => navigator.clipboard.readText()), await benHome.locator('.emoji').textContent());

  // Ana has never opened the app: scanning Ben shows Ana their own creature first.
  const benCode = await scan(benHome), a = await open(ana, benCode);
  assert.equal(new URL(a.url()).hash, '', 'link is cleared');
  await a.getByText('This is your creature').waitFor();
  assert.equal((await saved(a)).pending.theirs, benBefore.genome, 'Ana met the creature Ben is showing');
  await fits(a); await shot(a, '2-newcomer');
  await a.waitForTimeout(1500); await click(a, 'Start');

  // Ana asks, waits, reveals and keeps.
  const start = Date.now(), before = (await saved(a)).pending.kids;
  assert.match(await a.locator('.prompt').textContent(), /\?$/);
  assert.ok(await a.getByRole('button', { name: 'Reveal' }).isDisabled());
  assert.equal(await a.locator('.creature').count(), 0, 'no creatures to look at while talking');
  await a.waitForTimeout(3000); await fits(a); await shot(a, '3-ask');
  await a.reload(); await a.waitForSelector('.filling');
  await a.waitForSelector('.main:not(.filling)');
  const waited = Date.now() - start;
  assert.ok(waited > 9000 && waited < 13000, `reveal took ${waited}ms, and a refresh doesn't restart the wait`);
  await shot(a, '4-ready');
  await click(a, 'Reveal');
  assert.equal(await a.locator('.trio button').count(), 3);
  assert.ok(await a.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1), 'all three fit on one screen');
  await a.reload(); await a.waitForSelector('.trio');
  assert.deepEqual((await saved(a)).pending.kids, before, 'refresh keeps the litter');
  await a.locator('.trio button').nth(1).click(); await fits(a); await shot(a, '5-choose');
  await click(a, 'Keep');
  await a.getByText('Meet your new self').waitFor(); await shot(a, '6-after');
  assert.equal((await saved(a)).genome, before[1]);

  // Nothing changed for Ben, who can now scan Ana. Ben has played before, so goes straight to the question.
  assert.deepEqual(await saved(benHome), benBefore);
  const b = await open(ben, await scan(a));
  await b.getByRole('button', { name: 'Reveal' }).waitFor(); await b.waitForTimeout(1500); await shot(b, '3-ask-dark');

  // Awkward scans.
  const self = await open(ana, await scan(a)); await self.getByText('your own code').waitFor();
  const bad = await open(ana, base + '#<img src=x onerror=alert(1)>'); await bad.getByText("didn't come through").waitFor();
  assert.equal(await bad.locator('img').count(), 0);

  // Scanning inside the app, with a pretend camera pointed at Ana's code.
  const film = join(await mkdtemp(join(tmpdir(), 'meeutate-')), 'code.y4m');
  await filmCode(bad, film);
  const filming = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${film}`] });
  try {
    const eve = await phone('eve', { permissions: ['camera'] }, filming), e = await open(eve);
    await click(e, 'Scan a creature');
    await e.getByRole('button', { name: 'Reveal' }).waitFor({ timeout: 10000 });
    assert.equal((await saved(e)).pending.id, (await saved(bad)).id);
  } finally { await filming.close(); }
  const fay = await open(await phone('fay')); // no camera allowed
  await click(fay, 'Scan a creature'); await fay.getByText("camera isn't available").waitFor();

  // The same person again, straight away: a new meeting (while the daily limit is off).
  const again = await open(ana, benCode); await again.getByRole('button', { name: 'Reveal' }).waitFor();

  // Storage blocked.
  const cy = await phone('cy'); await cy.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }));
  await (await open(cy)).getByText("isn't saving").waitFor();

  // Eight quiet days later, with reduced motion.
  const dee = await phone('dee', { reducedMotion: 'reduce' }), d = await open(dee);
  await dee.clock.install({ time: Date.now() + 8 * 86400000 }); await d.reload(); await d.waitForSelector('svg');
  assert.equal((await saved(d)).genome.at(-1), 'A', 'vitality has run out');
  assert.equal(await d.evaluate(() => document.getAnimations().length), 0, 'nothing moves');
  await shot(d, '8-quiet-week');

  assert.deepEqual(errors, []);
  console.log('Two phones met. All checks passed.');
} finally { await browser.close(); server.close(); }
