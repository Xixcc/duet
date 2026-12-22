import { Course, EXTRA_ID } from './course';
import {
  FLY_SPEED, ORBIT_SPEED, MOTH_R, lanternX, hazardX, launchBody, stepFlight, trace, type Body, type FlightEvent,
} from './flight';
import type { CourseSpec, Item, Lantern, NightEvent } from './types';
import { WORLDS, eventAt } from './worlds';

export const DT = 1 / 120;
export const FOCUS_SLOW = 0.32;
export const MAX_LIVES = 5;
export const MAX_WINGS = 2;
export const MAX_CHICKS = 6;
/** Hops in a row that light the moth up, and how many hops it lasts. */
export const GLOW_FLOW = 10;
export const GLOW_HOPS = 7;
/** How far below you the owl waits. */
export const OWL_FAR = 340;
const OWL_REACH = 54;

export type HurtCause = 'web' | 'bat' | 'lost' | 'dark' | 'owl';

export interface Perks {
  magnet: number; // extra pickup radius
  focus: number; // seconds of slow time in a full bar
  lives: number; // extra starting light
}

export type SimEvent =
  | { type: 'launch' }
  | { type: 'catch'; lantern: Lantern; gained: number; perfect: boolean; skipped: number; flow: number; forward: boolean }
  | { type: 'item'; item: Item; x: number; y: number }
  | { type: 'hurt'; cause: HurtCause; lives: number; shielded: boolean }
  | { type: 'bounce' }
  | { type: 'flip' }
  | { type: 'station'; index: number }
  | { type: 'rescue' }
  | { type: 'flap' }
  | { type: 'glow'; on: boolean }
  | { type: 'night'; event: NightEvent | null }
  | { type: 'deliver'; count: number }
  | { type: 'scatter'; count: number }
  | { type: 'end'; won: boolean };

export interface RunStats {
  score: number;
  pollen: number;
  hops: number;
  perfects: number;
  skips: number;
  bestFlow: number;
  losses: number;
  stations: number;
  time: number;
  /** Chicks brought home. */
  chicks: number;
  glows: number;
}

const noStats = (): RunStats => ({
  score: 0, pollen: 0, hops: 0, perfects: 0, skips: 0, bestFlow: 0, losses: 0, stations: 0, time: 0, chicks: 0, glows: 0,
});

export interface Snapshot {
  v: 1;
  spec: Omit<CourseSpec, 'length'> & { length: number | null };
  perks: Perks;
  at: number;
  best: number;
  checkpoint: number;
  lives: number;
  shield: boolean;
  flow: number;
  stats: RunStats;
  taken: number[];
  continued: boolean;
  /** Added later; missing in older saves. */
  wings?: number;
  carried?: number;
  glow?: number;
}

export class Sim {
  readonly course: Course;
  readonly perks: Perks;
  t = 0;
  mode: 'orbit' | 'fly' | 'return' | 'over' = 'orbit';
  x = 0;
  y = 0;
  at = 0;
  /** Highest lantern reached. */
  best = 0;
  checkpoint = 0;
  angle = Math.PI * 0.75;
  dir = 1;
  radius = 46;
  /** Time and angle spent on the current lantern. */
  dwell = 0;
  swept = 0;
  body: Body | null = null;
  lives: number;
  shield = false;
  magnet = 0;
  flow = 0;
  focus = 1;
  holding = false;
  continued = false;
  won = false;
  /** Wing beats in hand; the fraction fills up with clean landings. */
  wings: number;
  flapped = false;
  /** Chicks flying along, not safe until the next station. */
  carried = 0;
  /** Hops left as a shining moth. */
  glow = 0;
  /** Height of the owl, or null when there is none. */
  owl: number | null = null;
  night: NightEvent | null = null;
  /** Steps since the start, and every launch (n * 2) and wing beat (n * 2 + 1). Replays the flight exactly. */
  n = 0;
  tape: number[] | null = [];
  taken = new Set<number>();
  events: SimEvent[] = [];
  stats: RunStats = noStats();
  private back = { x: 0, y: 0, t: 0 };
  private acc = 0;

  constructor(spec: CourseSpec, perks: Perks = { magnet: 0, focus: 1.8, lives: 0 }, course = new Course(spec)) {
    this.course = course;
    this.perks = perks;
    this.lives = Math.min(MAX_LIVES, spec.lives + perks.lives);
    this.wings = spec.plain ? 0 : 1;
    this.night = eventAt(spec, 1);
    if (this.night === 'owl') this.owl = OWL_FAR;
    this.place();
  }

  get lantern(): Lantern {
    return this.course.lanterns[this.at];
  }

  /** Points multiplier: grows every four hops made without idling a full lap. */
  get multiplier(): number {
    return Math.min(5, 1 + Math.floor(this.flow / 4));
  }

  get slowed(): boolean {
    return this.holding && this.mode === 'orbit' && this.focus > 0;
  }

  private place(): void {
    const l = this.lantern;
    this.x = lanternX(l, this.t) + Math.cos(this.angle) * this.radius;
    this.y = l.y + Math.sin(this.angle) * this.radius;
  }

  press(): void {
    if (this.mode === 'orbit') this.holding = true;
    else if (this.mode === 'fly') this.flap();
  }

  /** One wing beat per flight turns the moth straight at the nearest lantern above. */
  flap(): boolean {
    const b = this.body;
    if (this.mode !== 'fly' || !b || this.flapped || this.wings < 1) return false;
    let to: Lantern | null = null;
    let near = Infinity;
    for (let i = this.at + 1; i < Math.min(this.course.lanterns.length, this.at + 5); i++) {
      const l = this.course.lanterns[i];
      const d = Math.hypot(lanternX(l, this.t) - b.x, l.y - b.y);
      if (d < near) {
        near = d;
        to = l;
      }
    }
    if (!to) return false;
    this.tape?.push(this.n * 2 + 1);
    this.flapped = true;
    this.wings--;
    const dx = lanternX(to, this.t + near / FLY_SPEED) - b.x;
    const dy = to.y - b.y;
    const len = Math.hypot(dx, dy) || 1;
    b.vx = (dx / len) * FLY_SPEED;
    b.vy = (dy / len) * FLY_SPEED;
    b.age = Math.min(b.age, 0.4);
    this.events.push({ type: 'flap' });
    return true;
  }

  release(): void {
    if (!this.holding) return;
    this.holding = false;
    if (this.mode === 'orbit') this.launch();
  }

  /** The system took the touch away (call, notification shade): do not launch. */
  cancel(): void {
    this.holding = false;
  }

  launch(): void {
    if (this.mode !== 'orbit') return;
    const l = this.lantern;
    this.body = launchBody(lanternX(l, this.t), l.y, this.radius, this.angle, this.dir);
    this.mode = 'fly';
    this.flapped = false;
    this.tape?.push(this.n * 2);
    this.stats.hops++;
    this.events.push({ type: 'launch' });
  }

  /** Path the moth would take if released now. */
  aim(maxTime = 0.62, lead = 0): { path: number[]; hit: FlightEvent } {
    const l = this.lantern;
    const b = launchBody(lanternX(l, this.t), l.y, this.radius, this.angle + lead * this.dir, this.dir);
    const path = [b.x, b.y];
    const hit = trace(this.course, b, this.at, this.t, maxTime, path);
    return { path, hit };
  }

  update(realDt: number, speed = 1): void {
    // A long stall (app switch, slow frame) must never turn into a jump.
    const real = Math.min(realDt, 0.05);
    if (this.mode === 'over') return;
    const slow = this.slowed;
    if (slow) this.focus = Math.max(0, this.focus - real / this.perks.focus);
    else if (!this.holding) this.focus = Math.min(1, this.focus + real * 0.16);
    this.stats.time += real;
    this.acc += real * speed * (slow ? FOCUS_SLOW : 1);
    while (this.acc >= DT) {
      this.acc -= DT;
      this.step(DT);
    }
  }

  step(dt: number): void {
    if (this.mode === 'over') return;
    this.t += dt;
    this.n++;
    if (this.magnet > 0) this.magnet = Math.max(0, this.magnet - dt);
    if (this.mode === 'orbit') this.orbit(dt);
    else if (this.mode === 'fly') this.fly(dt);
    else this.returning(dt);
    if (this.night === 'owl') this.chase(dt);
    this.collect();
  }

  /** Climbs a little slower than an unhurried player; light keeps it away. */
  private chase(dt: number): void {
    // It sets off once you do.
    if (this.owl === null || this.mode !== 'orbit' || !this.best) return;
    const far = this.lantern.y + OWL_FAR;
    this.owl = Math.min(this.owl, far);
    if (this.glow) this.owl = Math.min(far, this.owl + 160 * dt);
    else this.owl -= (34 + 14 * this.course.difficultyAt(this.at)) * dt;
    if (this.owl - this.lantern.y >= OWL_REACH) return;
    this.owl = far;
    if (this.shield) {
      this.shield = false;
      this.events.push({ type: 'hurt', cause: 'owl', lives: this.lives, shielded: true });
    } else this.hurt('owl');
  }

  private setNight(): void {
    const next = eventAt(this.course.spec, this.best + 1);
    if (next === this.night) return;
    this.night = next;
    this.owl = next === 'owl' ? this.lantern.y + OWL_FAR : null;
    this.events.push({ type: 'night', event: next });
  }

  private dim(): void {
    if (!this.glow) return;
    this.glow = 0;
    this.events.push({ type: 'glow', on: false });
  }

  private orbit(dt: number): void {
    const l = this.lantern;
    this.dwell += dt;
    this.radius += (l.r - this.radius) * Math.min(1, dt * 9);
    const omega = (ORBIT_SPEED / l.r) * WORLDS[l.world].speed * (l.kind === 'swift' ? 1.55 : 1);
    this.angle += omega * this.dir * dt;
    this.swept += omega * dt;
    if (this.swept > Math.PI * 2 + 0.6 && this.flow > 0 && l.kind !== 'station') {
      this.flow = 0;
      this.dim();
    }
    if (l.kind === 'reversing' && this.dwell >= l.timer) {
      this.dwell = 0;
      this.dir = -this.dir;
      this.events.push({ type: 'flip' });
    }
    this.place();
    if (l.kind === 'fading' && this.dwell >= l.timer) this.hurt('dark');
  }

  private fly(dt: number): void {
    const b = this.body!;
    const bounces = b.bounces;
    const e = stepFlight(this.course, b, this.at, this.t, dt);
    this.x = b.x;
    this.y = b.y;
    if (b.bounces > bounces) this.events.push({ type: 'bounce' });
    if (e.type === 'catch') this.land(e.lantern, b);
    else if (e.type === 'hazard') {
      if (this.shield || this.glow) {
        // The shield, or a shining moth, burns the hazard away and the flight goes on.
        if (!this.glow) this.shield = false;
        const list = this.course.gaps[e.gap].hazards;
        list.splice(list.indexOf(e.hazard), 1);
        this.events.push({ type: 'hurt', cause: e.hazard.kind, lives: this.lives, shielded: true });
      } else this.hurt(e.hazard.kind);
    } else if (e.type === 'lost') this.hurt('lost');
  }

  private land(l: Lantern, b: Body): void {
    const cx = lanternX(l, this.t);
    const rx = b.x - cx;
    const ry = b.y - l.y;
    const cross = rx * b.vy - ry * b.vx;
    const miss = Math.abs(cross) / Math.hypot(b.vx, b.vy);
    const forward = l.i > this.best;
    const skipped = forward ? l.i - this.best - 1 : 0;
    const perfect = forward && Math.abs(miss - l.r) < 7;
    this.dir = cross >= 0 ? 1 : -1;
    this.angle = Math.atan2(ry, rx);
    this.radius = Math.hypot(rx, ry);
    this.mode = 'orbit';
    this.body = null;
    this.at = l.i;
    this.dwell = 0;
    this.swept = 0;
    let gained = 0;
    if (forward) {
      this.flow++;
      this.stats.bestFlow = Math.max(this.stats.bestFlow, this.flow);
      gained = (10 + skipped * 15 + (perfect ? 5 : 0)) * this.multiplier;
      this.stats.score += gained;
      if (perfect) {
        this.stats.perfects++;
        if (this.wings < MAX_WINGS && !this.course.spec.plain) this.wings = Math.min(MAX_WINGS, Math.round((this.wings + 0.25) * 4) / 4);
        if (this.owl !== null) this.owl += 50;
      }
      this.stats.skips += skipped;
      this.focus = Math.min(1, this.focus + 0.4);
      if (this.glow && --this.glow === 0) this.events.push({ type: 'glow', on: false });
      if (!this.course.spec.plain && !this.glow && this.flow % GLOW_FLOW === 0) {
        this.glow = GLOW_HOPS;
        this.stats.glows++;
        this.events.push({ type: 'glow', on: true });
      }
    }
    const before = this.best;
    this.best = Math.max(this.best, l.i);
    this.course.ensure(this.best + 8);
    this.events.push({ type: 'catch', lantern: l, gained, perfect, skipped, flow: this.flow, forward });
    if (!forward) {
      if (this.owl !== null) this.owl = Math.max(this.owl, l.y + OWL_FAR / 2);
      return;
    }
    if (l.i >= this.course.spec.length) {
      this.deliver();
      this.finish(true);
      return;
    }
    // A station counts even when it was skipped over on the way up.
    for (let i = before + 1; i <= l.i; i++) {
      if (!this.course.isStation(i)) continue;
      this.checkpoint = i;
      this.stats.stations++;
      this.lives = Math.min(Math.max(this.lives, this.course.spec.lives + this.perks.lives), this.lives + 1);
      this.events.push({ type: 'station', index: this.stats.stations });
      if (!this.course.spec.plain) this.wings = Math.min(MAX_WINGS, this.wings + 1);
      this.deliver();
    }
    this.setNight();
  }

  private deliver(): void {
    if (!this.carried) return;
    this.stats.chicks += this.carried;
    this.stats.score += this.carried * 25;
    this.events.push({ type: 'deliver', count: this.carried });
    this.carried = 0;
  }

  private hurt(cause: HurtCause): void {
    this.holding = false;
    this.flow = 0;
    this.dim();
    if (this.carried) {
      // On a ride only one gets away; elsewhere they all do.
      const count = this.course.spec.gentle ? 1 : this.carried;
      this.carried -= count;
      this.events.push({ type: 'scatter', count });
    }
    this.stats.losses++;
    this.lives--;
    this.events.push({ type: 'hurt', cause, lives: this.lives, shielded: false });
    if (this.lives <= 0) {
      if (!this.course.spec.gentle) {
        this.finish(false);
        return;
      }
      this.lives = this.course.spec.lives + this.perks.lives;
      this.at = this.checkpoint;
      this.events.push({ type: 'rescue' });
    }
    this.goBack();
  }

  private goBack(): void {
    this.body = null;
    this.back = { x: this.x, y: this.y, t: 0 };
    this.mode = 'return';
    this.angle = Math.PI * 0.75;
    this.dir = 1;
    this.dwell = 0;
    this.swept = 0;
    this.radius = this.lantern.r;
    if (this.owl !== null) this.owl = this.lantern.y + OWL_FAR;
  }

  private returning(dt: number): void {
    const dur = 0.65;
    this.back.t = Math.min(1, this.back.t + dt / dur);
    const l = this.lantern;
    const tx = lanternX(l, this.t) + Math.cos(this.angle) * l.r;
    const ty = l.y + Math.sin(this.angle) * l.r;
    const k = this.back.t * this.back.t * (3 - 2 * this.back.t);
    this.x = this.back.x + (tx - this.back.x) * k + Math.sin(k * Math.PI * 3) * 14 * (1 - k);
    this.y = this.back.y + (ty - this.back.y) * k;
    if (this.back.t >= 1) {
      this.mode = 'orbit';
      this.focus = 1;
    }
  }

  private finish(won: boolean): void {
    this.mode = 'over';
    this.won = won;
    this.events.push({ type: 'end', won });
  }

  /** One paid second chance in endless modes. */
  revive(): void {
    if (this.mode !== 'over' || this.won) return;
    this.continued = true;
    this.lives = 2;
    this.wings = Math.max(1, this.wings);
    this.goBack();
  }

  itemPos(it: Item): { x: number; y: number } {
    if (it.host < 0) return { x: it.x, y: it.y };
    const l = this.course.lanterns[it.host];
    return { x: lanternX(l, this.t) + it.ox, y: l.y + it.oy };
  }

  private collect(): void {
    if (this.mode === 'return') return;
    const reach = MOTH_R + 9 + this.perks.magnet + (this.magnet > 0 ? 60 : 0);
    const { gaps } = this.course;
    for (let g = Math.max(0, this.at - 2); g < Math.min(gaps.length, this.at + 5); g++) {
      for (const it of gaps[g].items) {
        if (this.taken.has(it.id)) continue;
        const p = this.itemPos(it);
        if (Math.hypot(p.x - this.x, p.y - this.y) > reach) continue;
        this.taken.add(it.id);
        if (it.kind === 'pollen') {
          this.stats.pollen += this.glow ? 2 : 1;
          this.stats.score += 2;
        } else if (it.kind === 'chick') this.carried = Math.min(MAX_CHICKS, this.carried + 1);
        else if (it.kind === 'shield') this.shield = true;
        else if (it.kind === 'light') this.lives = Math.min(MAX_LIVES, this.lives + 1);
        else this.magnet = 9;
        this.events.push({ type: 'item', item: it, x: p.x, y: p.y });
      }
    }
  }

  drain(): SimEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  /** What the level's pollen star counts; the fair's shower is a bonus on top. */
  totalPollen(): number {
    let n = 0;
    for (const g of this.course.gaps) for (const it of g.items) if (it.kind === 'pollen' && it.id < EXTRA_ID) n++;
    return n;
  }

  snapshot(): Snapshot {
    const { spec, gaps } = this.course;
    // Ids behind the play area can never be reached again, so the save stays small.
    const live = new Set<number>();
    for (let g = Math.max(0, this.checkpoint - 3); g < gaps.length; g++) for (const it of gaps[g].items) live.add(it.id);
    return {
      v: 1,
      spec: { ...spec, length: Number.isFinite(spec.length) ? spec.length : null },
      perks: this.perks, at: this.at, best: this.best, checkpoint: this.checkpoint, lives: this.lives,
      shield: this.shield, flow: this.flow, stats: { ...this.stats },
      taken: [...this.taken].filter((id) => live.has(id)), continued: this.continued,
      wings: this.wings, carried: this.carried, glow: this.glow,
    };
  }

  static restore(s: Snapshot): Sim {
    const sim = new Sim({ ...s.spec, length: s.spec.length ?? Infinity }, s.perks);
    sim.course.ensure(s.best + 8);
    sim.at = s.at;
    sim.best = s.best;
    sim.checkpoint = s.checkpoint;
    sim.lives = Math.max(1, s.lives);
    sim.shield = s.shield;
    sim.flow = s.flow;
    sim.stats = { ...noStats(), ...s.stats };
    sim.wings = s.wings ?? sim.wings;
    sim.carried = s.carried ?? 0;
    sim.glow = s.glow ?? 0;
    // Time starts over here, so the tape no longer fits.
    sim.tape = null;
    sim.night = eventAt(sim.course.spec, sim.best + 1);
    if (sim.night === 'owl') sim.owl = sim.lantern.y + OWL_FAR;
    sim.taken = new Set(s.taken);
    sim.continued = s.continued;
    sim.radius = sim.lantern.r;
    sim.place();
    return sim;
  }
}

export { hazardX, lanternX, FLY_SPEED };
