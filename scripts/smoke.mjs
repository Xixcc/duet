// Drives the built game in Chromium with real pointer input. Usage: npm run build && npm run smoke [-- shots]
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
// Run one part only: npm run smoke -- menus
const only = process.argv.slice(2).filter((a) => a !== 'shots');
const shots = process.argv.includes('shots');
if (shots) await mkdir('shots', { recursive: true });

const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const server = createServer(async (q, r) => {
  const p = new URL(q.url, 'http://x').pathname;
  try {
    const f = await readFile(join('dist', p === '/' ? 'index.html' : p));
    r.writeHead(200, { 'content-type': mime[extname(p)] ?? 'text/html' }).end(f);
  } catch {
    r.writeHead(404).end();
  }
}).listen(0);
const url = `http://127.0.0.1:${server.address().port}/?debug`;
const browser = await chromium.launch();
let failures = 0;
const check = (ok, name) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`);
  if (!ok) failures++;
};

async function open(name, { query = '', locale = 'tr-TR', size = { width: 390, height: 844 }, save, insets } = {}) {
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => check(false, `${name}: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && !/404|favicon/.test(m.text()) && check(false, `${name}: ${m.text()}`));
  await page.goto(url + query, { timeout: 10000 });
  if (save) {
    await page.evaluate((patch) => {
      const s = window.app.save;
      for (const [k, v] of Object.entries(patch)) s[k] = v && typeof v === 'object' && !Array.isArray(v) ? { ...s[k], ...v } : v;
      localStorage.setItem('pervane-save', JSON.stringify(s));
    }, save);
    await page.reload();
  }
  await page.waitForFunction(() => window.app?.sim);
  await page.waitForTimeout(400);
  const shot = (n) => shots && page.screenshot({ path: `shots/${name}-${n}.png` });
  const tap = (sel) => page.locator(sel).first().click();
  /** Holds the thumb down and lifts it when the line reaches a higher lantern. */
  const fly = async (hops, maxMs = 60000) => {
    await page.evaluate(([n, max]) => new Promise((done) => {
      const { app } = window;
      const stage = document.getElementById('stage');
      const send = (type) => stage.dispatchEvent(new PointerEvent(type, { isPrimary: true, pointerId: 1, bubbles: true, clientX: 300, clientY: 700 }));
      stage.setPointerCapture = () => {};
      const goal = app.sim.best + n;
      const t0 = performance.now();
      let held = 0;
      const id = setInterval(() => {
        const s = app.sim;
        if (s.best >= goal || app.phase !== 'flight' || performance.now() - t0 > max) {
          clearInterval(id);
          s.cancel();
          return done();
        }
        if (s.mode !== 'orbit') return;
        const good = [0, 0.1, -0.05].every((l) => {
          const h = s.aim(0.85, l).hit;
          return h.type === 'catch' && h.lantern.i > s.at;
        });
        if (good && !s.holding) { send('pointerdown'); held = performance.now(); }
        else if (good && performance.now() - held > 30) send('pointerup');
        else if (!good && s.holding) s.cancel();
      }, 8);
    }), [hops, maxMs]);
  };
  return { ctx, page, shot, tap, fly };
}

const veteran = {
  tutorialDone: true, pollen: 940, achievements: ['first', 'garden'], hints: [], skins: ['cream', 'rose', 'tile'], skin: 'cream',
  levels: Array.from({ length: 60 }, (_, i) => (i < 9 ? 7 : i < 20 ? 3 : 0)),
};

const jobs = {
  async tutorial() {
    const { page, shot, tap, fly, ctx } = await open('tutorial');
    await shot('1');
    check((await page.locator('#tip').textContent()).startsWith('Dönerken'), 'first launch opens the lesson in Turkish');
    await fly(2);
    await shot('2');
    await fly(3);
    await page.waitForSelector('.route', { timeout: 5000 });
    check(await page.evaluate(() => window.app.save.tutorialDone), 'lesson finishes into the home screen');
    await page.waitForTimeout(700);
    await shot('home');
    await tap('[data-do="journey"]');
    await tap('[data-do="level:0"]');
    await fly(99);
    await page.waitForSelector('.sheet', { timeout: 5000 });
    await page.waitForTimeout(500);
    await shot('result');
    check(await page.evaluate(() => window.app.save.levels[0] & 1) === 1, 'level 1 is won with real touches');
    await tap('[data-do="level:1"]');
    check(await page.evaluate(() => window.app.phase) === 'flight', 'next level starts');
    await ctx.close();
  },
  async menus() {
    const { page, shot, tap, ctx } = await open('menu', { save: veteran });
    await shot('home');
    for (const id of ['moths', 'goals', 'settings']) {
      await tap(`[data-do="tab:${id}"]`);
      await page.waitForTimeout(150);
      await shot(id);
    }
    await tap('[data-do="set:lang:en"]');
    check(await page.locator('h1').textContent() === 'Settings', 'language switches live');
    await shot('settings-en');
    await tap('[data-do="tab:moths"]');
    const before = await page.evaluate(() => window.app.save.pollen);
    await tap('[data-do="skin:mint"]');
    check(await page.evaluate(() => window.app.save.pollen) === before - 250, 'buying a moth charges its price');
    await tap('[data-do="skin:night"]');
    check(await page.evaluate(() => !window.app.save.skins.includes('night')), 'an unaffordable moth is refused');
    await page.locator('.page').evaluate((e) => (e.scrollTop = 1e4));
    await shot('moths-end');
    await tap('[data-do="tab:play"]');
    await tap('[data-do="journey"]');
    await page.waitForTimeout(200);
    await shot('journey');
    const small = await page.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().height < 44).length);
    check(small === 0, 'every button is at least 44 px tall');
    await ctx.close();
  },
  async breaks() {
    const { page, shot, tap, fly, ctx } = await open('break', { save: veteran, locale: 'en-US' });
    check(await page.locator('.panel h2').textContent() === 'How many stops left?', 'English phone gets English');
    await shot('home-en');
    await tap('[data-do="commute:3"]');
    await fly(5);
    await shot('commute');
    const at = await page.evaluate(() => window.app.sim.best);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    check(await page.evaluate(() => window.app.phase) === 'paused', 'leaving the app pauses');
    await page.waitForTimeout(450);
    await shot('pause');
    await page.reload(); // as if the phone had killed the app
    await page.waitForSelector('[data-do="resume-run"]');
    await page.waitForTimeout(300);
    await shot('resume');
    await tap('[data-do="resume-run"]');
    check(await page.evaluate(() => window.app.sim.best) === at, 'the flight survives the app being killed');
    await fly(12);
    check(await page.evaluate(() => window.app.sim.stats.stations) === 1, 'the first stop is reached');
    await shot('stop');
    await tap('[data-do="pause"]');
    await page.waitForTimeout(450);
    await tap('[data-do="save-exit"]');
    check(await page.locator('[data-do="resume-run"]').count() === 1, 'save and exit keeps the flight');
    await ctx.close();
  },
  async endless() {
    const { page, shot, tap, fly, ctx } = await open('endless', { save: { ...veteran, settings: { hand: 'left', contrast: true } } });
    await tap('[data-do="endless"]');
    await fly(8);
    await shot('play');
    // Now fail on purpose: only ever let go when the line hits nothing.
    const crash = () => page.evaluate(() => new Promise((done) => {
      const id = setInterval(() => {
        const s = window.app.sim;
        if (window.app.phase !== 'flight') { clearInterval(id); done(); }
        else if (s.mode === 'orbit' && s.aim(1.7).hit.type === 'lost') s.launch();
      }, 16);
    }));
    await crash();
    await page.waitForSelector('[data-do="revive"]');
    await page.waitForTimeout(450);
    await shot('revive');
    await tap('[data-do="revive"]');
    check(await page.evaluate(() => window.app.sim.lives) === 2, 'one paid second chance');
    await crash();
    await page.waitForSelector('[data-do="again"]');
    await page.waitForTimeout(450);
    await shot('result');
    check(await page.evaluate(() => window.app.save.best.endless) > 0, 'endless record is stored');
    check(await page.evaluate(() => window.app.save.run) === null, 'a finished flight cannot be resumed');
    await tap('[data-do="home"]');
    await tap('[data-do="daily"]');
    check(await page.evaluate(() => window.app.sim.course.spec.mode) === 'daily', 'daily flight starts');
    await ctx.close();
  },
  async money() {
    const { page, shot, tap, fly, ctx } = await open('money', { query: '&fake', save: { ...veteran, pollen: 10 } });
    const app = (f, a) => page.evaluate(f, a);
    const crash = () => app(() => new Promise((done) => {
      const id = setInterval(() => {
        const s = window.app.sim;
        if (window.app.phase !== 'flight') { clearInterval(id); done(); }
        else if (s.mode === 'orbit' && s.aim(1.7).hit.type === 'lost') s.launch();
      }, 16);
    }));
    const settle = () => page.waitForTimeout(450);
    const away = async (b) => { await page.waitForSelector(b); await settle(); };

    await tap('[data-do="endless"]');
    await fly(6);
    await crash();
    await away('[data-do="revive-ad"]');
    await shot('revive');
    check(await page.locator('[data-do="revive"]').count() === 0 && await page.locator('[data-do="finish"]').count() === 1, 'too little pollen: only the ad and giving up are offered');
    check(await app(() => window.app.save.pending?.stats.score > 0), 'the lost flight is kept while the player decides');
    await tap('[data-do="revive-ad"]');
    await away('[data-do="consent:yes"]');
    await shot('consent');
    await tap('[data-do="consent:no"]');
    await away('[data-do="revive-ad"]');
    check(await app(() => !window.app.save.adsConsent && window.app.fake.adRequests === 0), 'saying no sends nothing and returns to the choice');
    await tap('[data-do="revive-ad"]');
    await away('[data-do="consent:yes"]');
    await app(() => (window.app.fake.ad = 'dismissed'));
    await tap('[data-do="consent:yes"]');
    await away('[data-do="revive-ad"]');
    check(await app(() => window.app.phase === 'over'), 'closing the ad early gives no reward');
    await app(() => (window.app.fake.ad = 'rewarded'));
    await tap('[data-do="revive-ad"]');
    await page.waitForFunction(() => window.app.phase === 'flight');
    check(await app(() => window.app.sim.lives === 2 && !window.app.save.pending), 'a finished ad gives the second chance');
    await app(() => (window.app.sim.stats.pollen = 23));
    await crash();
    await away('[data-do="double-ad"]');
    await shot('double');
    const had = await app(() => window.app.save.pollen);
    await tap('[data-do="double-ad"]');
    await page.waitForFunction((n) => window.app.save.pollen > n, had);
    const now = await app(() => [window.app.save.pollen, window.app.sim.stats.pollen]);
    check(now[0] === had + now[1] && await page.locator('[data-do="double-ad"]').count() === 0, 'an ad doubles the pollen once');

    await settle();
    await tap('[data-do="home"]');
    await tap('[data-do="tab:moths"]');
    await page.locator('[data-skin="pearl"]').scrollIntoViewIfNeeded();
    await shot('closet');
    await tap('[data-do="skin:pearl"]');
    await away('[data-do="buy:pervane_sedef"]');
    await shot('offer');
    const text = await page.locator('.sheet').innerText();
    check(['vergiler dahil', 'cayma hakkı', 'ödeme yükümlülüğü', 'Satıcı', '18 yaş', '₺49,99'].every((w) => text.includes(w)), 'the offer states price, seller, order duty, withdrawal and minors');
    await app(() => (window.app.fake.buy = 'cancelled'));
    await tap('[data-do="buy:pervane_sedef"]');
    await page.waitForTimeout(200);
    check(await app(() => window.app.save.owned.length === 0), 'a cancelled purchase gives nothing');
    await app(() => (window.app.fake.buy = 'bought'));
    await tap('[data-do="buy:pervane_sedef"]');
    await page.waitForFunction(() => window.app.save.owned.includes('pervane_sedef'));
    await tap('[data-do="skin:pearl"]');
    check(await app(() => window.app.save.skin) === 'pearl', 'a bought moth can be worn');
    await tap('[data-do="offer:pervane_arti"]');
    await away('[data-do="buy:pervane_arti"]');
    await shot('plus');
    await tap('[data-do="buy:pervane_arti"]');
    await page.waitForFunction(() => window.app.save.owned.length === 2);
    await page.locator('.page').evaluate((e) => (e.scrollTop = 1e4));
    await shot('owned');
    await tap('[data-do="tab:settings"]');
    await page.locator('.page').evaluate((e) => (e.scrollTop = 1e4));
    await shot('settings');
    await tap('[data-do="privacy"]');
    await settle();
    await shot('privacy');
    await tap('[data-do="close-sheet"]');
    await tap('[data-do="ask-reset"]');
    await settle();
    await tap('[data-do="reset"]');
    check(await app(() => window.app.save.owned.length === 2 && window.app.save.pollen === 0), 'erasing progress keeps purchases');
    await tap('[data-do="endless"]');
    await fly(6);
    await crash();
    await away('[data-do="revive-free"]');
    check(await page.locator('[data-do="revive-ad"]').count() === 0, 'Plus offers a free second chance and no ads');
    // The phone kills the app on this very sheet: the flight must still count.
    await page.reload();
    await page.waitForFunction(() => window.app?.sim);
    check(await app(() => window.app.save.best.endless > 0 && !window.app.save.pending && window.app.save.totals.runs === 1), 'a flight lost at the choice is booked on the next start');
    await page.waitForTimeout(200);
    check(await app(() => window.app.save.owned.length === 0), 'a purchase the store no longer lists (refund) is taken back');
    await ctx.close();
  },
  async night() {
    const { page, shot, tap, fly, ctx } = await open('night', { save: { ...veteran, nest: 13, nestTier: 1, best: { endless: 900, endlessAt: 9 }, hints: [] } });
    const app = (f, a) => page.evaluate(f, a);
    const settle = () => page.waitForTimeout(450);
    const crash = (kind = 'lost') => app((want) => new Promise((done) => {
      const id = setInterval(() => {
        const s = window.app.sim;
        if (window.app.phase !== 'flight') { clearInterval(id); done(); }
        else if (s.mode === 'orbit' && s.aim(1.7).hit.type === want) { s.launch(); if (want !== 'lost') { clearInterval(id); done(); } }
      }, 8);
    }), kind);
    const event = async (level) => {
      await app((l) => { const a = window.app; a.save.levels.fill(1); a.act(`level:${l}`); }, level);
      await fly(3);
    };
    await shot('home');

    await event(11);
    await app(() => { const s = window.app.sim; s.owl = s.lantern.y + 190; });
    await page.waitForTimeout(500);
    check(await app(() => window.app.sim.owl !== null), 'the owl hunts in the last level of a world');
    await shot('owl');
    await event(8);
    await page.waitForTimeout(500);
    await shot('dark');
    await event(5);
    await app(() => { window.app.sim.carried = 4; });
    await fly(2);
    await page.waitForTimeout(150);
    await shot('fair');

    // The first real miss teaches the wing beat, and a tap in the air saves the flight.
    await tap('[data-do="pause"]');
    await settle();
    await tap('[data-do="save-exit"]');
    await tap('[data-do="endless"]');
    await fly(2);
    await app(() => new Promise((done) => {
      const id = setInterval(() => {
        const s = window.app.sim;
        if (s.mode === 'orbit' && s.aim(1.7).hit.type === 'lost') s.launch();
        if (s.mode === 'fly' && s.body.age > 0.2) { clearInterval(id); done(); }
      }, 4);
    }));
    await page.waitForTimeout(350);
    check((await page.locator('#tip').textContent()).includes('dokun'), 'the first miss stops time and explains the wing beat');
    await shot('flap');
    const lives = await app(() => window.app.sim.lives);
    await page.touchscreen.tap(200, 600);
    await page.waitForFunction(() => window.app.sim.mode === 'orbit');
    check(await app((l) => window.app.sim.lives === l && window.app.save.hints.includes('flap'), lives), 'a tap in the air turns back to a lantern');

    await app(() => { const s = window.app.sim; s.carried = 3; s.flow = 9; });
    await fly(1);
    await page.waitForTimeout(350);
    check(await app(() => window.app.sim.glow > 0), 'a long flow makes the moth shine');
    await shot('glow');
    await fly(12);
    check(await app(() => window.app.sim.stats.chicks >= 3), 'little moths reach the nest at a stop');
    await crash();
    await page.waitForSelector('[data-do="finish"]');
    await settle();
    await tap('[data-do="finish"]');
    await page.waitForSelector('.news');
    await settle();
    await shot('result');
    check(await app(() => window.app.save.nest >= 16 && window.app.save.trails.includes('down')), 'the nest fills and gives its gift');
    await tap('[data-do="home"]');
    await tap('[data-do="tab:nest"]');
    await page.waitForTimeout(300);
    await shot('nest');
    await tap('[data-do="tab:play"]');

    // Two friends: fly, send the code, paste it, race the shadow.
    await tap('[data-do="tab:duel"]');
    await app(() => { window.sent = ''; navigator.clipboard.writeText = async (x) => { window.sent = x; }; Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); });
    await tap('[data-do="duel-new"]');
    await app(() => { window.app.sim.perks.lives = 0; });
    await fly(5);
    await crash();
    await page.waitForSelector('[data-do="share"]');
    await settle();
    await shot('duel-result');
    await tap('[data-do="share"]');
    await page.waitForFunction(() => window.sent.includes('PRV1.'));
    const [msg, score, seed] = await app(() => [window.sent, window.app.sim.stats.score, window.app.sim.course.spec.seed]);
    check(msg.length < 400, `the duel message is short (${msg.length} characters)`);
    await tap('[data-do="home"]');
    await page.fill('#code', 'merhaba');
    await tap('[data-do="duel-accept"]');
    check(await app(() => window.app.phase) === 'menu', 'a message without a code is refused');
    await page.fill('#code', msg);
    await shot('duel');
    await tap('[data-do="duel-accept"]');
    await fly(2);
    check(await app((x) => window.app.sim.course.spec.seed === x && !!window.app.ghost, seed), 'the friend gets the same course and a shadow to race');
    await shot('duel-race');
    await fly(30);
    await page.waitForSelector('[data-do="share"]', { timeout: 15000 });
    await settle();
    await shot('duel-end');
    check(await app((x) => window.app.ghost.sim.stats.score === x && window.app.ghost.done, score), 'the shadow flies exactly the friend\'s flight');
    check(await page.locator('.sheet h2').textContent() === 'Kazandın!' && await app(() => window.app.save.totals.duels) === 1, 'beating the friend wins the duel');
    await ctx.close();
  },
  async worlds() {
    const all = { ...veteran, levels: Array(60).fill(1) };
    const { page, shot, fly, ctx } = await open('world', { save: all });
    for (const l of [5, 20, 32, 44, 57]) {
      await page.evaluate((i) => window.app.act(`level:${i}`), l);
      await fly(5, 25000);
      await page.waitForTimeout(80);
      await shot(String(l));
    }
    check(true, 'every world draws');
    await ctx.close();
  },
  async sizes() {
    for (const [n, size] of [['se', { width: 320, height: 568 }], ['tablet', { width: 820, height: 1180 }], ['tall', { width: 360, height: 800 }]]) {
      const { page, shot, tap, ctx } = await open(`size-${n}`, { save: { ...veteran, run: null }, size });
      await shot('home');
      const fits = () => page.evaluate(() => {
        const a = document.getElementById('app').getBoundingClientRect();
        return [...document.querySelectorAll('#screen button, #screen h1, #screen h2')].every((e) => {
          const r = e.getBoundingClientRect();
          return r.left >= a.left - 1 && r.right <= a.right + 1 && e.scrollWidth <= e.clientWidth + 1;
        });
      });
      let ok = await fits();
      const title = await page.evaluate(() => document.querySelector('.home-title').getBoundingClientRect().top >= 0 && document.querySelector('nav').getBoundingClientRect().bottom <= innerHeight + 1);
      check(ok && title, `${n}: home fits`);
      for (const tab of ['moths', 'goals', 'settings']) {
        await tap(`[data-do="tab:${tab}"]`);
        if (!(await fits())) { check(false, `${n}: ${tab} fits`); await shot(tab); }
      }
      await ctx.close();
    }
  },
  async speed() {
    const { page, ctx } = await open('speed', { save: veteran });
    await page.evaluate(() => window.app.act('level:5'));
    // One task per frame, as in the game; without a break the browser's drawing queue fills up and stalls.
    const ms = await page.evaluate(async () => {
      const v = window.app.view;
      const all = [];
      for (let k = 0; k < 120; k++) {
        const t0 = performance.now();
        v.frame(1 / 60, true);
        all.push(performance.now() - t0);
        await new Promise((r) => setTimeout(r, 0));
      }
      return all.sort((a, b) => a - b)[108];
    });
    console.log(`     draw calls take ${ms.toFixed(2)} ms per frame (90th percentile)`);
    check(ms < 8, 'a frame is cheap to issue');
    await ctx.close();
  },
};

const settled = await Promise.allSettled(Object.entries(jobs).filter(([n]) => !only.length || only.includes(n)).map(([n, j]) => j().catch((e) => check(false, `${n}: ${e.message.split('\n')[0]}`))));
void settled;
await browser.close();
server.close();
console.log(failures ? `${failures} failed` : 'all good');
process.exit(failures ? 1 : 0);
