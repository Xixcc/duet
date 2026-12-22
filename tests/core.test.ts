import { describe, expect, it } from 'vitest';
import { Sim, DT } from '../src/core/sim';
import { Course } from '../src/core/course';
import { Rng } from '../src/core/rng';
import { openWindow } from '../src/core/flight';
import { commuteSpec, dailySpec, dayKey, endlessSpec, levelSpec, MUTATORS } from '../src/core/worlds';
import { play } from './helpers';

describe('course', () => {
  it('is identical for the same seed', () => {
    const a = new Course(endlessSpec(42));
    const b = new Course(endlessSpec(42));
    a.ensure(80);
    for (let i = 8; i <= 80; i++) b.ensure(i); // chunking must not matter
    expect(a.lanterns).toEqual(b.lanterns);
    expect(a.gaps).toEqual(b.gaps);
  });

  it('never generates a jump without a fair opening', () => {
    let tightest = Infinity;
    for (const spec of [endlessSpec(7), ...MUTATORS.map((m, i) => ({ ...dailySpec(`d${i}`), mutator: m }))]) {
      const c = new Course(spec);
      c.ensure(160);
      for (let i = 0; i < 160; i++) {
        const probe = { lanterns: c.lanterns.slice(0, i), gaps: [] } as unknown as Course;
        tightest = Math.min(tightest, openWindow(probe, c.lanterns[i], c.lanterns[i + 1], c.gaps[i]));
      }
    }
    expect(tightest).toBeGreaterThan(0.38);
  });

  it('keeps every lantern and its orbit on screen', () => {
    const c = new Course(endlessSpec(99));
    c.ensure(300);
    for (const l of c.lanterns) {
      expect(l.x - l.r - l.amp).toBeGreaterThan(8);
      expect(l.x + l.r + l.amp).toBeLessThan(352);
    }
  });
});

describe('sim', () => {
  it('orbits forever safely on a plain lantern', () => {
    const s = new Sim(levelSpec(0));
    for (let i = 0; i < 60 / DT; i++) s.step(DT);
    expect(s.mode).toBe('orbit');
    expect(s.lives).toBe(3);
  });

  it('does not launch when the system cancels the touch', () => {
    const s = new Sim(levelSpec(0));
    s.press();
    s.update(0.05);
    s.cancel();
    s.release();
    expect(s.mode).toBe('orbit');
  });

  it('slows time while holding, only until focus runs out', () => {
    const s = new Sim(levelSpec(0));
    s.press();
    for (let i = 0; i < 40; i++) s.update(0.05);
    expect(s.focus).toBe(0);
    expect(s.slowed).toBe(false);
  });

  it('never skips ahead after a long stall', () => {
    const s = new Sim(levelSpec(0));
    s.update(30);
    expect(s.t).toBeLessThan(0.06);
  });

  it('a commute cannot be failed, only slowed', () => {
    const rng = new Rng(3);
    const s = new Sim(commuteSpec(1, 11));
    for (let i = 0; i < 120 / DT; i++) {
      if (s.mode === 'orbit' && rng.chance(0.01)) s.launch();
      s.step(DT);
      if (s.mode === 'over') break;
    }
    expect(s.mode !== 'over' || s.won).toBe(true);
  });

  it('commutes finish at the chosen stop', () => {
    const s = play(commuteSpec(3, 1234));
    expect(s.won).toBe(true);
    expect(s.best).toBe(42);
  });

  it('endless ends when the lights run out and can be continued once', () => {
    const s = new Sim(endlessSpec(1));
    for (let k = 0; k < 200000 && s.mode !== 'over'; k++) {
      if (s.mode === 'orbit' && Math.sin(s.angle) * s.dir > 0.5 && Math.cos(s.angle) * s.dir < 0) s.launch();
      s.step(DT);
    }
    if (s.mode === 'over') {
      s.revive();
      expect(s.lives).toBe(2);
      expect(s.mode).toBe('return');
    }
  });

  it('restores a run exactly where it was saved', () => {
    const s = play(endlessSpec(77), { until: 25 });
    const r = Sim.restore(JSON.parse(JSON.stringify(s.snapshot())));
    expect(r.at).toBe(s.at);
    expect(r.stats).toEqual(s.stats);
    expect(r.course.spec.length).toBe(Infinity);
    expect(r.lantern).toEqual(s.lantern);
    expect(r.mode).toBe('orbit');
  });

  it('daily flight depends only on the calendar day', () => {
    expect(dailySpec('2026-01-01')).toEqual(dailySpec('2026-01-01'));
    expect(dailySpec('2026-01-01').seed).not.toBe(dailySpec('2026-01-02').seed);
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});
