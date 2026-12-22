// Script cost per frame, scaled to an old phone. Usage: npm run build && npm run perf [-- 10]
// The factor (10 = ten times slower than this machine) is an assumption, not a phone measurement.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const rate = Number(process.argv[2] ?? 10);
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const server = createServer(async (q, r) => {
  const p = new URL(q.url, 'http://x').pathname;
  const f = await readFile(join('dist', p === '/' ? 'index.html' : p)).catch(() => null);
  r.writeHead(f ? 200 : 404, { 'content-type': mime[extname(p)] ?? 'text/html' }).end(f);
}).listen(0);
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
await page.goto(`http://127.0.0.1:${server.address().port}/?debug`);
await page.waitForFunction(() => window.app?.sim);
await page.evaluate(() => { window.app.finishTutorial(); });
const out = await page.evaluate(async () => {
  const { app } = window;
  const breathe = () => new Promise((r) => setTimeout(r, 0));
  const res = {};
  const add = (name, a, limit) => {
    a.sort((x, y) => x - y);
    res[name] = { median: a[a.length >> 1], p95: a[Math.floor(a.length * 0.95)], worst: a[a.length - 1], limit };
  };
  const time = (f) => { const t = performance.now(); f(); return performance.now() - t; };
  // Stop the page's own loop; frames are stepped by hand so only our work is timed.
  window.requestAnimationFrame = () => 0;
  await new Promise((r) => setTimeout(r, 200));
  for (const [name, level] of [['frame, garden', 0], ['frame, fair', 41], ['frame, dark', 56], ['frame, owl', 59]]) {
    app.save.levels.fill(1);
    app.act(`level:${level}`);
    app.phase = 'flight';
    let ts = performance.now();
    app.last = ts;
    const all = [];
    const land = [];
    for (let k = 0; k < 240 && app.phase === 'flight'; k++) {
      const s = app.sim;
      if (s.mode === 'orbit') {
        s.holding = k % 3 === 0;
        const h = s.aim(0.85).hit;
        if (h.type === 'catch' && h.lantern.i > s.at) s.launch();
      }
      const best = s.best;
      const ms = time(() => app.loop((ts += 1000 / 60)));
      (app.sim.best > best ? land : all).push(ms);
      if (k % 20 === 0) await breathe();
    }
    add(name, all, 12);
    if (land.length) add('  landing', land, 16.7);
  }
  add('grow endless', Array.from({ length: 12 }, (_, k) => { const c = app.sim.course; const n = new c.constructor({ ...c.spec, seed: k, length: Infinity }); return time(() => n.ensure(9)); }), 100); // once, when a flight starts
  const steps = [];
  for (const w of [0, 1, 2, 3, 4]) {
    app.view.scenes.clear();
    let sc;
    steps.push(time(() => { sc = app.view.scene(w); }));
    for (const f of sc.steps) steps.push(time(f));
  }
  add('scene step', steps, 50);
  return res;
});
let bad = false;
for (const r of Object.values(out)) for (const k of ['median', 'p95', 'worst']) r[k] *= rate;
for (const [n, r] of Object.entries(out)) {
  const slow = r.p95 > r.limit;
  bad ||= slow;
  console.log(`${slow ? 'SLOW' : 'ok  '} ${n.padEnd(15)} median ${r.median.toFixed(1)}  p95 ${r.p95.toFixed(1)}  worst ${r.worst.toFixed(1)} ms  (limit ${r.limit})`);
}
console.log(`times are scaled ${rate}x`);
await browser.close();
server.close();
process.exit(bad ? 1 : 0);
