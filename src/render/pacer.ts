/**
 * Watches real frame times and asks for a lighter picture when the phone falls behind.
 * If a lighter picture does not help (battery saver caps the rate at 30, say), it goes back.
 */
export class Pacer {
  private times: number[] = [];
  private skip = 30;
  private before = 0;
  private done = false;
  quality: number;

  constructor(quality = 0) {
    this.quality = quality;
  }

  /** Forget the current sample: after a pause or a resize the next frames say nothing. */
  reset(): void {
    this.times = [];
    this.skip = 30;
  }

  /** Takes one frame's length in ms; returns true when the quality has changed. */
  frame(ms: number): boolean {
    if (this.done) return false;
    if (this.skip > 0) {
      this.skip--;
      return false;
    }
    if (ms > 250) return false; // the app was away
    if (this.times.push(ms) < 75) return false;
    // The median: a few hitches are not a slow phone.
    const typical = this.times.sort((a, b) => a - b)[37];
    this.reset();
    if (this.before && typical > this.before * 0.9) {
      this.quality--;
      this.done = true;
      return true;
    }
    this.before = 0;
    if (typical <= 21 || this.quality >= 2) return false;
    this.before = typical;
    this.quality++;
    return true;
  }
}
