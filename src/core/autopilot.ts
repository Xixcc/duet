import type { Sim } from './sim';

/**
 * Plays by the same rules as the player: watches the aiming line and lets go when it reaches a
 * higher lantern. `sloppy` adds a delay after that moment, like a thumb on a bumpy bus.
 * Used by the menu backdrop and by the tests that prove every level can be finished.
 */
export class Autopilot {
  private wait = -1;
  private tick = 0;
  private sim: Sim;
  private sloppy: () => number;
  private patience: number;

  constructor(sim: Sim, sloppy: () => number = () => 0, patience = 0) {
    this.sim = sim;
    this.sloppy = sloppy;
    this.patience = patience;
  }

  step(dt: number): void {
    const s = this.sim;
    if (s.mode !== 'orbit') {
      this.wait = -1;
      return;
    }
    if (this.wait >= 0) {
      this.wait -= dt;
      if (this.wait < 0) s.launch();
      return;
    }
    if (s.dwell < this.patience) return;
    if (this.tick++ % 3) return;
    // Leave only when a slightly earlier or later release would work too.
    const open = [0, 0.12, -0.08, 0.03, 0.07].every((lead) => {
      const { hit } = s.aim(0.85, lead);
      return hit.type === 'catch' && hit.lantern.i > s.at;
    });
    if (open) this.wait = this.sloppy();
  }
}
