import { Rng } from './rng';
import { W, type CourseSpec, type Gap, type Hazard, type Item, type ItemKind, type Lantern, type LanternKind } from './types';
import { WORLDS, eventAt } from './worlds';
import { launchBody, openWindow, trace, type FlightMap } from './flight';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Ids of extras start here. They have their own dice, so older saved flights keep their layout. */
export const EXTRA_ID = 1e6;

/**
 * Lazily generated, deterministic sequence of lanterns. Every gap is checked with the
 * real flight code before it is accepted, so an impossible jump can never be generated.
 */
export class Course {
  lanterns: Lantern[] = [];
  gaps: Gap[] = [];
  readonly spec: CourseSpec;
  private rng: Rng;
  private nextItem = 1;

  constructor(spec: CourseSpec) {
    this.spec = spec;
    this.rng = new Rng(spec.seed);
    this.lanterns.push({
      i: 0, kind: 'station', x: W / 2, y: 0, r: 46, amp: 0, period: 4, phase: 0, timer: 0, world: spec.world,
    });
    this.ensure(8);
  }

  worldAt(i: number): number {
    const { mode, world, stationEvery } = this.spec;
    if (mode === 'journey' || !stationEvery) return world;
    // Scenery changes after each station.
    return (world + Math.floor(Math.max(0, i - 1) / stationEvery)) % WORLDS.length;
  }

  difficultyAt(i: number): number {
    return clamp(this.spec.difficulty + this.spec.ramp * i, 0, 1);
  }

  isStation(i: number): boolean {
    const { stationEvery, length } = this.spec;
    return i === 0 || i === length || (stationEvery > 0 && i % stationEvery === 0);
  }

  ensure(upTo: number): void {
    const last = Math.min(upTo, this.spec.length);
    if (!Number.isFinite(last)) throw new RangeError('An endless course cannot be generated whole');
    while (this.lanterns.length <= last) this.grow();
  }

  private pickKind(i: number, d: number): LanternKind {
    if (this.isStation(i)) return 'station';
    const rng = this.rng;
    const m = this.spec.mutator;
    if (m === 'moving' && rng.chance(0.4)) return 'moving';
    if (m === 'swift' && rng.chance(0.5)) return 'swift';
    let roll = rng.next();
    // Special lanterns ease in: none on the first hops, full odds when hard.
    const scale = i < 3 ? 0 : lerp(0.55, 1.15, d);
    for (const [kind, p] of Object.entries(WORLDS[this.worldAt(i)].kinds)) {
      roll -= p * scale;
      if (roll < 0) return kind as LanternKind;
    }
    return 'normal';
  }

  private grow(): void {
    const i = this.lanterns.length;
    const from = this.lanterns[i - 1];
    for (let attempt = 0; ; attempt++) {
      // Each failed attempt removes ambition until the jump is trivially open.
      const ease = Math.min(1, attempt / 12);
      const to = this.makeLantern(i, from, ease);
      const gap = this.makeGap(i, from, to, ease);
      const need = lerp(0.6, 0.4, this.difficultyAt(i));
      if (attempt > 24 || openWindow(this, from, to, gap) >= need) {
        this.addPollen(from, to, gap);
        this.lanterns.push(to);
        this.gaps.push(gap);
        if (!this.spec.plain) this.addExtras(from, to, gap);
        return;
      }
    }
  }

  private makeLantern(i: number, from: Lantern, ease: number): Lantern {
    const rng = this.rng;
    const d = this.difficultyAt(i) * (1 - ease);
    const kind = this.pickKind(i, d);
    const r = kind === 'station' ? 46 : rng.range(lerp(42, 32, d), lerp(50, 42, d));
    const amp = kind === 'moving' ? rng.range(24, lerp(40, 70, d)) : 0;
    const margin = r + 18 + amp;
    const dy = rng.range(lerp(132, 146, d), lerp(150, 186, d));
    const reach = lerp(70, 120, d) * (1 - ease * 0.6);
    let x = clamp(from.x + rng.range(-reach, reach), margin, W - margin);
    if (kind === 'station') x = lerp(x, W / 2, 0.6);
    return {
      i, kind, x, y: from.y - dy, r, amp,
      period: rng.range(lerp(5, 3.8, d), lerp(6.5, 4.8, d)),
      phase: rng.range(0, Math.PI * 2),
      timer: kind === 'fading' ? lerp(6.5, 4, d) : kind === 'reversing' ? lerp(3.4, 2.2, d) : 0,
      world: this.worldAt(i),
    };
  }

  private makeGap(i: number, from: Lantern, to: Lantern, ease: number): Gap {
    const rng = this.rng;
    const rules = WORLDS[this.worldAt(i)];
    const m = this.spec.mutator;
    const d = this.difficultyAt(i);
    const hazards: Hazard[] = [];
    const bottom = from.y - from.r;
    const top = to.y + to.r;
    const mid = (bottom + top) / 2;
    const room = (bottom - top) / 2;
    const odds = i < 3 ? 0 : (1 - ease) * lerp(0.5, 1.2, d);
    const bats = m === 'bats' ? 0.7 : rules.bats;
    if (room > 21 && rng.chance(bats * odds)) {
      hazards.push({
        kind: 'bat', x: W / 2, y: mid, r: 10, amp: rng.range(90, 145),
        period: rng.range(lerp(6.5, 4.6, d), 7), phase: rng.range(0, Math.PI * 2),
      });
    } else if (room > 23 && rng.chance(rules.webs * odds)) {
      const side = rng.chance(0.5) ? 1 : -1;
      hazards.push({
        kind: 'web', x: clamp((from.x + to.x) / 2 + side * rng.range(26, 74), 18, W - 18), y: mid,
        r: rng.range(12, 16), amp: 0, period: 1, phase: 0,
      });
    }
    const windOdds = m === 'windy' ? 0.7 : rules.wind;
    const wind = i >= 2 && rng.chance(windOdds) ? (rng.chance(0.5) ? 1 : -1) * rng.range(110, lerp(190, 300, d)) * (1 - ease) : 0;
    return { items: [], hazards, wind, yBottom: from.y, yTop: to.y };
  }

  private addExtras(from: Lantern, to: Lantern, gap: Gap): void {
    const i = to.i;
    const rng = new Rng((this.spec.seed ^ Math.imul(i, 0x9e3779b1)) >>> 0);
    const event = eventAt(this.spec, i);
    let id = EXTRA_ID + i * 40;
    const put = (kind: ItemKind, x: number, y: number) => gap.items.push({ id: id++, kind, x, y, host: -1, ox: 0, oy: 0 });
    if (i > 3 && rng.chance(event === 'dark' ? 0.4 : 0.2)) {
      const spot = this.chickSpot(from, to, gap, rng);
      if (spot) put('chick', spot[0], spot[1]);
    }
    if (event === 'fair') {
      // A shower of pollen across the whole gap: any way over picks some up.
      for (let k = 0; k < 7; k++) {
        const x = rng.range(34, W - 34);
        const y = lerp(from.y - from.r, to.y + to.r, rng.range(0.05, 0.95));
        if (gap.hazards.every((h) => h.kind !== 'web' || Math.hypot(h.x - x, h.y - y) > h.r + 14)) put('pollen', x, y);
      }
    }
  }

  /** Off the easy line, but always on a line that also reaches the next lantern. */
  private chickSpot(from: Lantern, to: Lantern, gap: Gap, rng: Rng): [number, number] | null {
    const n = this.lanterns.length;
    const map: FlightMap = { lanterns: this.lanterns.slice(n - 2), gaps: [{ ...gap, hazards: gap.hazards.filter((h) => h.kind === 'web') }] };
    const lines: [number, number][] = [];
    for (const dir of [1, -1]) {
      for (let k = 0; k < 24; k++) {
        const path: number[] = [];
        const b = launchBody(from.x, from.y, from.r, (k / 24) * Math.PI * 2, dir);
        if (b.vy > 160) continue;
        const e = trace(map, b, 0, 0, 0.85, path, 1 / 60);
        const at = (path.length >> 2) * 2;
        if (e.type === 'catch' && e.lantern === to && path.length > 6) lines.push([path[at], path[at + 1]]);
      }
    }
    if (lines.length < 3) return null;
    lines.sort((a, b) => a[0] - b[0]);
    // Second from the edge of what is possible, so there is a little room on both sides.
    return lines[rng.chance(0.5) ? 1 : lines.length - 2];
  }

  private addPollen(from: Lantern, to: Lantern, gap: Gap): void {
    const rng = this.rng;
    const add = (kind: ItemKind, x: number, y: number, host = -1, ox = 0, oy = 0) => {
      const item: Item = { id: this.nextItem++, kind, x, y, host, ox, oy };
      gap.items.push(item);
    };
    const rich = this.spec.mutator === 'pollen' ? 1.6 : 1;
    const side = rng.chance(0.5) ? 1 : -1;
    if (rng.chance(0.62 * rich)) {
      // A trail along the matching tangent of both orbits: following it is the clean line.
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const len = Math.hypot(dx, dy);
      const nx = (-dy / len) * side;
      const ny = (dx / len) * side;
      for (const t of [0.36, 0.5, 0.64]) {
        const off = lerp(from.r, to.r, t);
        const x = from.x + dx * t + nx * off;
        const y = from.y + dy * t + ny * off;
        if (x > 12 && x < W - 12 && gap.hazards.every((h) => h.kind !== 'web' || Math.hypot(h.x - x, h.y - y) > h.r + 14)) {
          add('pollen', x, y);
        }
      }
    }
    if (to.kind !== 'station' && rng.chance(0.2 * rich)) {
      // A ring around the lantern: worth a full lap, at the cost of your flow.
      const n = 5;
      const a0 = rng.range(0, Math.PI * 2);
      for (let k = 0; k < n; k++) {
        const a = a0 + (k / n) * Math.PI * 2;
        const ox = Math.cos(a) * to.r;
        const oy = Math.sin(a) * to.r;
        add('pollen', to.x + ox, to.y + oy, to.i, ox, oy);
      }
    }
    if (to.i > 3 && rng.chance(0.075)) {
      const kind = rng.pick<ItemKind>(['shield', 'light', 'magnet']);
      add(kind, lerp(from.x, to.x, 0.5) - side * 26, lerp(from.y, to.y, 0.5));
    }
  }
}
