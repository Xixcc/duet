import { Autopilot } from '../src/core/autopilot';
import { DT, Sim } from '../src/core/sim';
import type { CourseSpec } from '../src/core/types';

export function play(spec: CourseSpec, opts: { sloppy?: () => number; until?: number; max?: number } = {}) {
  const sim = new Sim(spec);
  const bot = new Autopilot(sim, opts.sloppy);
  const max = (opts.max ?? 400) / DT;
  let n = 0;
  while (sim.mode !== 'over' && n++ < max && sim.best < (opts.until ?? Infinity)) {
    bot.step(DT);
    sim.step(DT);
    sim.drain();
  }
  return sim;
}
