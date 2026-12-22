import { expect, it } from 'vitest';
import { PACK, PLUS } from '../src/monetize/config';
import { SKINS, TRAILS } from '../src/meta/catalog';
import { applyRun, buy, type RunResult } from '../src/meta/progress';
import { freshSave, has, parseSave, setOwned } from '../src/meta/save';

const stats = { score: 100, pollen: 10, hops: 9, perfects: 2, skips: 1, bestFlow: 6, losses: 0, stations: 0, time: 40, chicks: 0, glows: 0 };
const run: RunResult = { mode: 'endless', won: false, stats, coursePollen: 0, level: null, stops: null, day: null };

it('never hands out pack items for pollen', () => {
  const s = { ...freshSave(), pollen: 1e6 };
  for (const k of SKINS.filter((x) => x.pack)) expect(buy(s, 'skins', k.id)).toBe(false);
  for (const k of TRAILS.filter((x) => x.pack)) expect(buy(s, 'trails', k.id)).toBe(false);
  expect(s.pollen).toBe(1e6);
});

it('opens a bought pack, keeps it offline and takes it back after a refund', () => {
  const s = freshSave();
  setOwned(s, [PACK, 'something-else']);
  expect(s.owned).toEqual([PACK]);
  expect(buy(s, 'skins', 'pearl')).toBe(true);
  const back = parseSave(JSON.stringify(s));
  expect(back.skin).toBe('pearl');
  setOwned(back, []);
  expect([back.skin, has(back, 'skins', 'pearl')]).toEqual(['cream', false]);
});

it('doubles flight pollen with Plus, without speeding up missions or totals', () => {
  const [free, plus] = [freshSave(), freshSave()];
  setOwned(plus, [PLUS]);
  applyRun(free, run);
  const out = applyRun(plus, run);
  expect(out.doubled).toBe(10);
  expect(plus.pollen - free.pollen).toBe(10);
  expect(plus.totals).toEqual(free.totals);
});

it('reads saves from before purchases existed, and ignores a broken pending flight', () => {
  const old = JSON.parse(JSON.stringify(freshSave()));
  for (const k of ['owned', 'adsConsent', 'pending']) delete old[k];
  const s = parseSave(JSON.stringify(old));
  expect([s.owned, s.adsConsent, s.pending]).toEqual([[], false, null]);
  expect(parseSave(JSON.stringify({ ...old, pending: { stats: {} } })).pending).toBeNull();
});
