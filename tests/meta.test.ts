import { describe, expect, it } from 'vitest';
import { applyRun, buy, buyUpgrade, claimMission, fillMissions, MISSIONS, missionById, ACHIEVEMENTS, type RunResult } from '../src/meta/progress';
import { freshSave, levelOpen, nextLevel, parseSave, worldOpen } from '../src/meta/save';
import { SKINS, TRAILS } from '../src/meta/catalog';
import { en } from '../src/i18n/en';
import { tr } from '../src/i18n/tr';
import { WORLDS } from '../src/core/worlds';

const stats = (o = {}) => ({ score: 100, pollen: 10, hops: 9, perfects: 2, skips: 1, bestFlow: 6, losses: 0, stations: 0, time: 40, chicks: 0, glows: 0, ...o });
const run = (o: Partial<RunResult> = {}): RunResult => ({ mode: 'journey', won: true, stats: stats(), coursePollen: 14, level: 0, stops: null, day: null, ...o });

describe('progress', () => {
  it('awards stars once and keeps them across runs', () => {
    const s = freshSave();
    expect(applyRun(s, run({ stats: stats({ losses: 1, pollen: 3 }) })).mask).toBe(1);
    const again = applyRun(s, run());
    expect(again.mask).toBe(7);
    expect(again.newStars).toBe(2);
    expect(applyRun(s, run()).newStars).toBe(0);
    expect(s.levels[0]).toBe(7);
  });

  it('gives no stars for a failed level', () => {
    const s = freshSave();
    applyRun(s, run({ won: false }));
    expect(s.levels[0]).toBe(0);
    expect(s.pollen).toBeGreaterThanOrEqual(10);
  });

  it('opens levels in order and the next world after eight', () => {
    const s = freshSave();
    expect(levelOpen(s, 1)).toBe(false);
    for (let i = 0; i < 7; i++) applyRun(s, run({ level: i }));
    expect(worldOpen(s, 1)).toBe(false);
    expect(applyRun(s, run({ level: 7 })).worldOpened).toBe(1);
    expect(levelOpen(s, 12)).toBe(true);
    expect(nextLevel(s)).toBe(8);
  });

  it('counts the daily streak by calendar day, across months', () => {
    const s = freshSave();
    const day = (d: string) => applyRun(s, run({ mode: 'daily', level: null, day: d }));
    expect(day('2026-02-28').bonus).toBe(40);
    expect(day('2026-02-28').bonus).toBe(0);
    expect(day('2026-03-01').bonus).toBe(50);
    expect(s.daily.streak).toBe(2);
    day('2026-03-05');
    expect(s.daily.streak).toBe(1);
  });

  it('keeps three different missions and pays only finished ones', () => {
    const s = freshSave();
    fillMissions(s);
    for (let k = 0; k < 60; k++) {
      expect(new Set(s.missions.map((m) => missionById(m.id)!.metric)).size).toBe(3);
      const m = s.missions[k % 3];
      expect(claimMission(s, m.id)).toBe(0);
      m.progress = missionById(m.id)!.goal;
      expect(claimMission(s, m.id)).toBeGreaterThan(0);
    }
  });

  it('never sells what cannot be paid for', () => {
    const s = freshSave();
    expect(buy(s, 'skins', 'rose')).toBe(false);
    expect(buy(s, 'skins', 'paper')).toBe(false);
    expect(buyUpgrade(s, 'magnet')).toBe(false);
    s.pollen = 270;
    expect(buy(s, 'skins', 'rose')).toBe(true);
    expect(buy(s, 'skins', 'rose')).toBe(true); // wearing again is free
    expect(buyUpgrade(s, 'magnet')).toBe(true);
    expect(s.pollen).toBe(0);
  });
});

describe('save', () => {
  it('round-trips', () => {
    const s = freshSave();
    s.pollen = 55;
    s.levels[3] = 7;
    s.best.commute = { '3': 900 };
    expect(parseSave(JSON.stringify(s))).toEqual(s);
  });

  it('survives damaged data', () => {
    for (const bad of ['', '{', 'null', '[]', '5', '{"levels":"x","pollen":"9","skins":null,"settings":[]}', '{"run":{"snapshot":{}},"skin":"zzz","upgrades":{"magnet":99}}']) {
      const s = parseSave(bad);
      expect(s.levels).toHaveLength(60);
      expect(s.pollen).toBe(0);
      expect(s.skin).toBe('cream');
      expect(s.run).toBeNull();
      expect(s.upgrades.magnet).toBeLessThanOrEqual(3);
    }
  });
});

describe('texts', () => {
  const shape = (o: unknown): unknown =>
    Array.isArray(o) ? o.length : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, shape(v)])) : typeof o;

  it('Turkish and English cover the same keys', () => expect(shape(en)).toEqual(shape(tr)));

  it('everything in the catalogue has a name', () => {
    for (const d of [tr, en]) {
      for (const s of SKINS) expect(d.skins).toHaveProperty(s.id);
      for (const s of TRAILS) expect(d.trails).toHaveProperty(s.id);
      for (const a of ACHIEVEMENTS) expect(d.ach).toHaveProperty(a.id);
      for (const m of MISSIONS) expect(d.mission).toHaveProperty(m.metric);
      for (const w of WORLDS) expect(d.worlds).toHaveProperty(w.id);
    }
  });
});
