import type { CourseSpec, LanternKind, Mutator, NightEvent } from './types';
import { hashSeed } from './rng';

export interface WorldRules {
  id: string;
  /** Glass panes on both sides: the moth bounces instead of flying off. */
  walls: boolean;
  wind: number;
  bats: number;
  webs: number;
  speed: number;
  kinds: Partial<Record<LanternKind, number>>;
}

/** Each world teaches one idea; the last one mixes them all. */
export const WORLDS: WorldRules[] = [
  { id: 'garden', walls: false, wind: 0, bats: 0, webs: 0.45, speed: 1, kinds: { swift: 0.12 } },
  { id: 'bazaar', walls: true, wind: 0, bats: 0, webs: 0.3, speed: 1.02, kinds: { moving: 0.42, swift: 0.12 } },
  { id: 'harbor', walls: false, wind: 0, bats: 0.45, webs: 0.12, speed: 1.05, kinds: { moving: 0.15, reversing: 0.32 } },
  { id: 'mountain', walls: false, wind: 0.6, bats: 0.12, webs: 0.15, speed: 1.08, kinds: { fading: 0.36, reversing: 0.12 } },
  { id: 'dawn', walls: true, wind: 0.25, bats: 0.28, webs: 0.22, speed: 1.12, kinds: { moving: 0.2, fading: 0.18, reversing: 0.16, swift: 0.12 } },
];

export const LEVELS_PER_WORLD = 12;
export const LEVEL_COUNT = WORLDS.length * LEVELS_PER_WORLD;
/** Finishing this many levels of a world opens the next one. */
export const UNLOCK_AFTER = 8;

/** Levels that break the rhythm of a world; the owl guards the last one. */
export const LEVEL_EVENTS: Partial<Record<number, NightEvent>> = { 5: 'fair', 8: 'dark', 11: 'owl' };

export function levelSpec(level: number): CourseSpec {
  const world = Math.floor(level / LEVELS_PER_WORLD);
  const n = level % LEVELS_PER_WORLD;
  return {
    mode: 'journey',
    seed: hashSeed(`pervane-level-${level}`),
    world,
    difficulty: Math.min(1, world * 0.13 + (n / (LEVELS_PER_WORLD - 1)) * 0.42),
    ramp: 0,
    length: 8 + Math.floor(n * 0.75) + world,
    stationEvery: 0,
    lives: 3,
    gentle: false,
    event: LEVEL_EVENTS[n],
  };
}

export const COMMUTE_STOPS = [1, 3, 5, 10] as const;
export const STOP_LENGTH = 14;

export function commuteSpec(stops: number, seed: number): CourseSpec {
  return {
    mode: 'commute', seed, world: seed % WORLDS.length, difficulty: 0.12, ramp: 0.004,
    length: stops * STOP_LENGTH, stationEvery: STOP_LENGTH, lives: 3, gentle: true,
  };
}

export function endlessSpec(seed: number): CourseSpec {
  return {
    mode: 'endless', seed, world: 0, difficulty: 0.08, ramp: 0.0065,
    length: Infinity, stationEvery: 16, lives: 3, gentle: false,
  };
}

export const DUEL_LENGTH = 24;

/** Same seed, same course: two friends fly it on two phones without a server. */
export function duelSpec(seed: number): CourseSpec {
  return {
    mode: 'duel', seed, world: seed % WORLDS.length, difficulty: 0.22, ramp: 0.014,
    length: DUEL_LENGTH, stationEvery: 0, lives: 3, gentle: false,
    event: ([undefined, 'fair', 'dark', 'owl'] as const)[(seed >>> 9) % 4],
  };
}

/** What happens on the way to lantern i. */
export function eventAt(spec: CourseSpec, i: number): NightEvent | null {
  if (spec.plain || i < 1) return null;
  if (spec.event) return spec.event;
  const { mode, stationEvery, seed } = spec;
  if (!stationEvery) return null;
  const leg = Math.floor((i - 1) / stationEvery);
  // The first leg and every fourth one are quiet.
  if (leg % 4 === 0) return null;
  // A ride has to stay safe while circling, so no owl there.
  const night: NightEvent[] = mode === 'commute' ? ['fair', 'dark'] : ['fair', 'dark', 'owl'];
  return night[((seed >>> 5) + leg) % night.length];
}

export const MUTATORS: Mutator[] = ['windy', 'bats', 'swift', 'moving', 'pollen'];

/** Local calendar day, so the daily flight changes at the player's own midnight. */
export function dayKey(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function dailySpec(day: string): CourseSpec {
  const seed = hashSeed(`pervane-daily-${day}`);
  return {
    mode: 'daily', seed, world: seed % WORLDS.length, difficulty: 0.25, ramp: 0.007,
    length: Infinity, stationEvery: 16, lives: 3, gentle: false,
    mutator: MUTATORS[(seed >>> 8) % MUTATORS.length],
  };
}
