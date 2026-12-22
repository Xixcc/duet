import { Course } from './course';
import { DT, Sim, type Perks } from './sim';
import { duelSpec } from './worlds';

/** A finished flight, small enough to paste into a message. */
export interface Tape {
  score: number;
  /** Steps the flight took. */
  steps: number;
  /** Perks that change where the moth goes. */
  magnet: number;
  lives: number;
  marks: number[];
}

export const tapeOf = (s: Sim): Tape | null =>
  s.tape && { score: s.stats.score, steps: s.n, magnet: s.perks.magnet, lives: s.perks.lives, marks: s.tape };

/** Flies a recorded flight again beside the player, in the same slowed or paused time. */
export class Ghost {
  readonly sim: Sim;
  private at = 0;
  private tape: Tape;

  constructor(live: Sim, tape: Tape) {
    this.tape = tape;
    // The course is already built whole; only the hazards can change during a flight.
    const own = Object.create(Course.prototype) as Course;
    Object.assign(own, live.course, { gaps: live.course.gaps.map((g) => ({ ...g, hazards: [...g.hazards] })) });
    const perks: Perks = { magnet: tape.magnet, lives: tape.lives, focus: 1 };
    this.sim = new Sim(live.course.spec, perks, own);
  }

  get done(): boolean {
    return this.sim.mode === 'over' || this.sim.n >= this.tape.steps;
  }

  follow(n: number): void {
    const { sim, tape } = this;
    while (sim.n < n && !this.done) {
      while (this.at < tape.marks.length && tape.marks[this.at] >> 1 === sim.n) {
        if (tape.marks[this.at++] & 1) sim.flap();
        else sim.launch();
      }
      sim.step(DT);
      sim.events.length = 0;
    }
  }
}

export interface Duel {
  seed: number;
  tape: Tape;
}

const PREFIX = 'PRV1.';
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

const sum = (bytes: number[]): number => bytes.reduce((a, b) => (Math.imul(a, 31) + b) & 0xffff, 7);

function pack(bytes: number[]): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const [a, b = 0, c = 0] = bytes.slice(i, i + 3);
    const v = (a << 16) | (b << 8) | c;
    const n = Math.min(3, bytes.length - i) + 1;
    for (let k = 0; k < n; k++) out += ABC[(v >> (18 - 6 * k)) & 63];
  }
  return out;
}

function unpack(text: string): number[] {
  const out: number[] = [];
  let v = 0;
  let bits = 0;
  for (const ch of text) {
    v = ((v << 6) | ABC.indexOf(ch)) & 0xffffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((v >> bits) & 255);
    }
  }
  return out;
}

/** Duels are flown without upgrades, so only the seed, the score and the marks travel. */
export function duelCode({ seed, tape }: Duel): string {
  const bytes: number[] = [];
  const put = (n: number) => {
    let v = n;
    for (; v > 127; v = Math.floor(v / 128)) bytes.push((v % 128) | 128);
    bytes.push(v);
  };
  put(seed);
  put(tape.score);
  put(tape.steps);
  let last = 0;
  for (const m of tape.marks) {
    put(((m >> 1) - last) * 2 + (m & 1));
    last = m >> 1;
  }
  const s = sum(bytes);
  return PREFIX + pack([s >> 8, s & 255, ...bytes]);
}

/** Finds a code anywhere in a pasted message. Anything damaged or made up gives null. */
export function readDuel(text: string): Duel | null {
  const found = /PRV1\.([\w-]{8,4000})/.exec(text);
  if (!found) return null;
  const [hi, lo, ...bytes] = unpack(found[1]);
  if (sum(bytes) !== (hi << 8 | lo)) return null;
  const nums: number[] = [];
  let v = 0;
  let unit = 1;
  for (const b of bytes) {
    v += (b & 127) * unit;
    unit *= 128;
    if (unit > 2 ** 42) return null;
    if (b < 128) {
      nums.push(v);
      v = 0;
      unit = 1;
    }
  }
  const [seed, score, steps, ...deltas] = nums;
  if (unit !== 1 || steps === undefined || seed >= 2 ** 32 || score > 1e6 || steps > 4e6 || deltas.length > 2000) return null;
  let at = 0;
  const marks = deltas.map((d) => {
    at += Math.floor(d / 2);
    return at * 2 + (d % 2);
  });
  if (at > steps) return null;
  return { seed, tape: { score, steps, magnet: 0, lives: 0, marks } };
}

export const newDuel = (seed: number): Sim => {
  const sim = new Sim(duelSpec(seed));
  sim.course.ensure(Infinity);
  return sim;
};
