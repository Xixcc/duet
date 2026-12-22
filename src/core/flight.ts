import type { Course } from './course';
import { W, type Gap, type Hazard, type Lantern } from './types';
import { WORLDS } from './worlds';

export const FLY_SPEED = 340;
export const ORBIT_SPEED = 128;
export const CATCH_MARGIN = 15;
export const MOTH_R = 7;
export const EDGE = 8;
export const MAX_FLIGHT = 1.7;

export function lanternX(l: Lantern, t: number): number {
  return l.amp ? l.x + Math.sin((t / l.period) * Math.PI * 2 + l.phase) * l.amp : l.x;
}

export function hazardX(h: Hazard, t: number): number {
  return h.amp ? h.x + Math.sin((t / h.period) * Math.PI * 2 + h.phase) * h.amp : h.x;
}

export interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  bounces: number;
}

export type FlightEvent =
  | { type: 'none' }
  | { type: 'catch'; lantern: Lantern }
  | { type: 'hazard'; hazard: Hazard; gap: number }
  | { type: 'lost' };

const NONE: FlightEvent = { type: 'none' };

/** The parts of a course that flight needs; lets a candidate gap be tested before it is added. */
export interface FlightMap {
  lanterns: Lantern[];
  gaps: Gap[];
}

/**
 * Advances a flying body by dt. The game, the aiming line, the generator's fairness check and the
 * autopilot all go through here, so what the line shows is what will happen.
 */
export function stepFlight(map: FlightMap, b: Body, from: number, t: number, dt: number): FlightEvent {
  const lo = Math.max(0, from - 3);
  for (let g = lo; g < Math.min(map.gaps.length, from + 5); g++) {
    const gap = map.gaps[g];
    if (gap.wind && b.y <= gap.yBottom && b.y > gap.yTop) b.vx += gap.wind * dt;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.age += dt;

  const world = map.lanterns[Math.min(from + 1, map.lanterns.length - 1)].world;
  if (WORLDS[world].walls && b.bounces < 2) {
    if ((b.x < EDGE && b.vx < 0) || (b.x > W - EDGE && b.vx > 0)) {
      b.x = Math.max(EDGE, Math.min(W - EDGE, b.x));
      b.vx = -b.vx;
      b.bounces++;
    }
  }

  for (let g = lo; g < Math.min(map.gaps.length, from + 5); g++) {
    for (const h of map.gaps[g].hazards) {
      if (Math.hypot(hazardX(h, t) - b.x, h.y - b.y) < h.r + MOTH_R) return { type: 'hazard', hazard: h, gap: g };
    }
  }
  for (let i = Math.max(0, from - 2); i < Math.min(map.lanterns.length, from + 6); i++) {
    if (i === from && b.bounces === 0) continue;
    const l = map.lanterns[i];
    if (Math.hypot(lanternX(l, t) - b.x, l.y - b.y) <= l.r + CATCH_MARGIN) return { type: 'catch', lantern: l };
  }
  const startY = map.lanterns[from].y;
  if (b.age > MAX_FLIGHT || b.x < -26 || b.x > W + 26 || b.y > startY + 230) return { type: 'lost' };
  return NONE;
}

export function launchBody(cx: number, cy: number, r: number, angle: number, dir: number): Body {
  return {
    x: cx + Math.cos(angle) * r,
    y: cy + Math.sin(angle) * r,
    vx: -Math.sin(angle) * dir * FLY_SPEED,
    vy: Math.cos(angle) * dir * FLY_SPEED,
    age: 0,
    bounces: 0,
  };
}

export const TRACE_DT = 1 / 120;

export function trace(map: FlightMap, b: Body, from: number, t: number, maxTime = MAX_FLIGHT, path?: number[], dt = TRACE_DT): FlightEvent {
  let n = 0;
  for (let s = 0; s < maxTime; s += dt) {
    const e = stepFlight(map, b, from, t + s + dt, dt);
    if (path && (n++ % 4 === 0 || e.type !== 'none')) path.push(b.x, b.y);
    if (e.type !== 'none') return e;
  }
  return NONE;
}

/**
 * Widest continuous stretch of the orbit, in radians, from which letting go reaches the next
 * lantern. Returns the worst case over both directions and several moments in time. Bats are
 * ignored because they always move on.
 */
export function openWindow(course: Course, from: Lantern, to: Lantern, gap: Gap): number {
  const still: Gap = { ...gap, hazards: gap.hazards.filter((h) => h.kind === 'web') };
  const map: FlightMap = {
    lanterns: [...course.lanterns.slice(-3).filter((l) => l !== from), from, to],
    gaps: [],
  };
  const at = map.lanterns.length - 2;
  // Gaps are indexed by their lower lantern, so pad to line up with the short lantern list.
  while (map.gaps.length < at) map.gaps.push({ items: [], hazards: [], wind: 0, yTop: 1e9, yBottom: 1e9 });
  map.gaps.push(still);
  const STEPS = 48;
  const moments = from.amp || to.amp ? [0, 1.3, 2.6, 3.9] : [0];
  let worst = Infinity;
  for (const t of moments) {
    for (const dir of [1, -1]) {
      const cx = lanternX(from, t);
      const ok: boolean[] = [];
      for (let k = 0; k < STEPS; k++) {
        const b = launchBody(cx, from.y, from.r, (k / STEPS) * Math.PI * 2, dir);
        // Coarse steps and a short horizon: this runs on the phone while playing.
        const e = b.vy > 160 ? NONE : trace(map, b, at, t, 0.85, undefined, 1 / 60);
        ok.push(e.type === 'catch' && e.lantern === to);
      }
      let best = 0;
      let run = 0;
      for (let k = 0; k < STEPS * 2; k++) {
        run = ok[k % STEPS] ? run + 1 : 0;
        best = Math.max(best, Math.min(run, STEPS));
      }
      worst = Math.min(worst, (best / STEPS) * Math.PI * 2);
    }
  }
  return worst;
}
