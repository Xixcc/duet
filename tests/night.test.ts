import { describe, expect, it } from 'vitest';
import { Course, EXTRA_ID } from '../src/core/course';
import { MOTH_R, trace, launchBody } from '../src/core/flight';
import { duelCode, Ghost, newDuel, readDuel, tapeOf } from '../src/core/ghost';
import { Rng } from '../src/core/rng';
import { DT, GLOW_FLOW, Sim, type SimEvent } from '../src/core/sim';
import { commuteSpec, dailySpec, DUEL_LENGTH, endlessSpec, eventAt, levelSpec } from '../src/core/worlds';
import { Autopilot } from '../src/core/autopilot';
import { play } from './helpers';

/** Launches at a moment that is bound to miss. */
function miss(s: Sim): void {
  for (let i = 0; i < 4000; i++) {
    if (s.mode === 'orbit' && s.aim(1.7).hit.type === 'lost') return s.launch();
    s.step(DT);
  }
  throw new Error('no way to miss');
}

function until(s: Sim, done: () => boolean, max = 20): SimEvent[] {
  const seen: SimEvent[] = [];
  for (let i = 0; i < max / DT && !done(); i++) {
    s.step(DT);
    seen.push(...s.drain());
  }
  return seen;
}

describe('wing beat', () => {
  it('turns most lost flights back to a lantern, once per flight', () => {
    let saved = 0;
    for (let seed = 0; seed < 40; seed++) {
      const s = new Sim(endlessSpec(seed));
      miss(s);
      until(s, () => s.body!.age > 0.3);
      s.press();
      expect(s.wings).toBe(0);
      s.wings = 2;
      expect(s.flap()).toBe(false);
      until(s, () => s.mode !== 'fly');
      if (s.stats.losses === 0) saved++;
    }
    expect(saved).toBeGreaterThan(36);
  });

  it('comes back with clean landings and stations, never above two', () => {
    const s = play(endlessSpec(5), { until: 60 });
    expect(s.wings).toBeLessThanOrEqual(2);
    expect(s.wings).toBeGreaterThan(1);
  });
});

describe('shine', () => {
  it('starts after a long flow, doubles pollen and burns hazards', () => {
    const s = play(endlessSpec(8), { until: GLOW_FLOW + 8 });
    expect(s.stats.glows).toBeGreaterThan(0);
    const g = new Sim(endlessSpec(8));
    g.glow = 3;
    g.lives = 1;
    miss(g);
    g.course.gaps[0].hazards.push({ kind: 'web', x: 180, y: -80, r: 200, amp: 0, period: 1, phase: 0 });
    const seen = until(g, () => g.course.gaps[0].hazards.length === 0, 1);
    expect(seen.some((e) => e.type === 'hurt' && e.shielded)).toBe(true);
    expect(g.lives).toBe(1);
  });
});

describe('chicks', () => {
  it('always sit on a line that also reaches the next lantern', () => {
    let count = 0;
    for (let seed = 1; seed < 6; seed++) {
      const c = new Course(endlessSpec(seed));
      c.ensure(120);
      c.gaps.forEach((g, i) => {
        for (const it of g.items.filter((x) => x.kind === 'chick')) {
          count++;
          const [from, to] = [c.lanterns[i], c.lanterns[i + 1]];
          const still = { lanterns: [from, to], gaps: [{ ...g, hazards: g.hazards.filter((h) => h.kind === 'web') }] };
          let ok = false;
          for (let k = 0; k < 360 && !ok; k++) {
            for (const dir of [1, -1]) {
              const path: number[] = [];
              const e = trace(still, launchBody(from.x, from.y, from.r, (k / 180) * Math.PI, dir), 0, 0, 0.9, path);
              if (e.type !== 'catch' || e.lantern !== to) continue;
              for (let p = 0; p < path.length; p += 2) ok ||= Math.hypot(path[p] - it.x, path[p + 1] - it.y) < MOTH_R + 9;
            }
          }
          expect(ok, `seed ${seed}, gap ${i}`).toBe(true);
        }
      });
    }
    expect(count).toBeGreaterThan(60);
  });

  it('are brought home at a station and lost with a light', () => {
    const s = new Sim(commuteSpec(3, 4));
    s.carried = 3;
    miss(s);
    until(s, () => s.stats.losses > 0);
    expect(s.carried).toBe(2);
    const e = new Sim(endlessSpec(4));
    e.carried = 3;
    miss(e);
    until(e, () => e.stats.losses > 0);
    expect(e.carried).toBe(0);
    const h = play(levelSpec(9));
    expect(h.won).toBe(true);
    expect(h.carried).toBe(0);
  });
});

describe('night events', () => {
  it('leave rides, the lesson and the first leg in peace', () => {
    for (let i = 1; i < 200; i++) {
      expect(eventAt(commuteSpec(10, 1234 + i), i)).not.toBe('owl');
      expect(eventAt({ ...endlessSpec(i), plain: true }, i)).toBeNull();
    }
    for (let i = 1; i <= 16; i++) expect(eventAt(endlessSpec(i), i)).toBeNull();
    const kinds = new Set(Array.from({ length: 100 }, (_, i) => eventAt(endlessSpec(3), i + 1)));
    expect(kinds).toEqual(new Set([null, 'owl', 'dark', 'fair']));
  });

  it('the owl catches a moth that waits, but gives time to aim', () => {
    for (const level of [11, 59]) {
      const s = new Sim(levelSpec(level));
      const bot = new Autopilot(s);
      while (s.best < 1 || s.mode !== 'orbit') {
        bot.step(DT);
        s.step(DT);
      }
      const t0 = s.t;
      until(s, () => s.stats.losses > 0);
      expect(s.t - t0).toBeGreaterThan(5.5);
      expect(s.t - t0).toBeLessThan(9);
    }
  });

  it('extras never change where lanterns stand or what the pollen star needs', () => {
    const [a, b] = [new Sim(levelSpec(5)), new Sim({ ...levelSpec(5), event: undefined, plain: true })];
    for (const s of [a, b]) s.course.ensure(Infinity);
    expect(a.course.lanterns).toEqual(b.course.lanterns);
    expect(a.totalPollen()).toBe(b.totalPollen());
    expect(a.course.gaps.flatMap((g) => g.items).filter((i) => i.id >= EXTRA_ID).length).toBeGreaterThan(20);
  });
});

describe('ghost and duel', () => {
  const clumsy = (seed: number, plan = newDuel(seed)) => {
    const rng = new Rng(seed);
    const bot = new Autopilot(plan, () => rng.range(0, 0.16));
    for (let i = 0; i < 300 / DT && plan.mode !== 'over'; i++) {
      bot.step(DT);
      if (plan.mode === 'fly' && rng.chance(0.004)) plan.press();
      plan.step(DT);
      plan.drain();
    }
    return plan;
  };

  it('replays whole flights step for step, falls and wing beats included', () => {
    let hurt = 0;
    let flaps = 0;
    for (let seed = 1; seed <= 25; seed++) {
      const s = clumsy(seed);
      const duel = readDuel(`Geç bakalım! ${duelCode({ seed, tape: tapeOf(s)! })} :)`)!;
      expect(duel.seed).toBe(seed);
      const g = new Ghost(newDuel(duel.seed), duel.tape);
      g.follow(1e9);
      expect([g.sim.stats, g.sim.best, g.sim.n]).toEqual([{ ...s.stats }, s.best, s.n]);
      expect(duel.tape.score).toBe(s.stats.score);
      hurt += s.stats.losses;
      flaps += s.tape!.filter((m) => m & 1).length;
    }
    expect(hurt).toBeGreaterThan(5);
    expect(flaps).toBeGreaterThan(5);
  });

  it('fits in a message and refuses damaged codes', () => {
    const s = clumsy(77);
    const code = duelCode({ seed: 4000000000, tape: tapeOf(s)! });
    expect(code.length).toBeLessThan(200);
    expect(readDuel(code)!.seed).toBe(4000000000);
    for (let i = 5; i < code.length; i++) {
      const bad = code.slice(0, i) + (code[i] === 'A' ? 'B' : 'A') + code.slice(i + 1);
      const d = readDuel(bad);
      if (d) expect(d.tape.marks.length).toBeLessThan(2000);
    }
    for (const junk of ['', 'merhaba', 'PRV1.', 'PRV1.AAAAAAAAAAAA', code.slice(0, -4)]) expect(readDuel(junk)).toBeNull();
  });

  it('every kind of duel can be won', () => {
    for (let k = 0; k < 24; k++) {
      const seed = k * 512 + k;
      const s = clumsy(seed, newDuel(seed));
      expect(s.best).toBeGreaterThan(8);
      const clean = play(newDuel(seed).course.spec);
      expect(clean.won, `seed ${seed}`).toBe(true);
      expect(clean.best).toBe(DUEL_LENGTH);
    }
  });
});

it('opens flights saved before these features', () => {
  const s = play(endlessSpec(77), { until: 25 });
  const old = JSON.parse(JSON.stringify(s.snapshot()));
  for (const k of ['wings', 'carried', 'glow']) delete old[k];
  delete old.stats.chicks;
  delete old.stats.glows;
  const r = Sim.restore(old);
  expect([r.wings, r.carried, r.stats.chicks]).toEqual([1, 0, 0]);
  expect(tapeOf(r)).toBeNull();
  expect(dailySpec('2026-12-22').plain).toBeUndefined();
});
