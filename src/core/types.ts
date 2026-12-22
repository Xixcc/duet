export type Mode = 'journey' | 'commute' | 'endless' | 'daily' | 'duel';
export type LanternKind = 'normal' | 'moving' | 'fading' | 'reversing' | 'swift' | 'station';
export type ItemKind = 'pollen' | 'shield' | 'light' | 'magnet' | 'chick';
/** Something that takes over a stretch of the night. */
export type NightEvent = 'owl' | 'dark' | 'fair';

export interface Lantern {
  i: number;
  kind: LanternKind;
  x: number;
  y: number;
  /** Orbit radius. */
  r: number;
  /** Horizontal travel (moving lanterns). */
  amp: number;
  period: number;
  phase: number;
  /** Seconds until the flame dies after landing (fading) or the orbit flips (reversing). */
  timer: number;
  world: number;
}

export interface Item {
  id: number;
  kind: ItemKind;
  x: number;
  y: number;
  /** Orbit-ring pollen follows its lantern. */
  host: number;
  ox: number;
  oy: number;
}

export interface Hazard {
  kind: 'web' | 'bat';
  x: number;
  y: number;
  r: number;
  amp: number;
  period: number;
  phase: number;
}

/** Everything between lantern i and lantern i + 1. */
export interface Gap {
  items: Item[];
  hazards: Hazard[];
  /** Sideways acceleration while flying in this gap. */
  wind: number;
  yTop: number;
  yBottom: number;
}

export interface CourseSpec {
  mode: Mode;
  seed: number;
  world: number;
  /** Difficulty 0..1 at the start. */
  difficulty: number;
  /** Difficulty gained per lantern (endless style modes). */
  ramp: number;
  /** Final lantern index, or Infinity. */
  length: number;
  /** A resting station every n lanterns (0 = only the last one). */
  stationEvery: number;
  lives: number;
  /** Running out of light returns you to the last station instead of ending the run. */
  gentle: boolean;
  mutator?: Mutator;
  /** One event for the whole course (levels and duels). */
  event?: NightEvent;
  /** Lesson and menu backdrop: no events, no chicks, no wing beats. */
  plain?: boolean;
}

export type Mutator = 'windy' | 'bats' | 'swift' | 'moving' | 'pollen';

export const W = 360;
