/** All sound is synthesised, so the app ships no audio files and works offline. */

// Five-note scales (semitones from the root), one per world.
const SCALES = [
  { root: 220, steps: [0, 2, 4, 7, 9] },
  { root: 196, steps: [0, 1, 5, 7, 8] },
  { root: 207.65, steps: [0, 3, 5, 7, 10] },
  { root: 174.61, steps: [0, 2, 5, 7, 9] },
  { root: 233.08, steps: [0, 2, 4, 7, 11] },
];

export type Sfx = 'launch' | 'perfect' | 'pollen' | 'power' | 'hurt' | 'station' | 'win' | 'lose' | 'flip' | 'bounce' | 'tap' | 'buy';

class Sound {
  private ctx: AudioContext | null = null;
  private fx!: GainNode;
  private music!: GainNode;
  private timer = 0;
  private nextAt = 0;
  private beat = 0;
  private world = 0;
  private calm = false;
  private on = { sound: true, music: true };
  private pollenRun = 0;
  private pollenAt = 0;

  /** Must be called from a touch: phones keep audio locked until then. */
  unlock(): void {
    try {
      if (!this.ctx) {
        this.ctx = new AudioContext({ latencyHint: 'interactive' });
        const out = this.ctx.createDynamicsCompressor();
        out.connect(this.ctx.destination);
        this.fx = this.ctx.createGain();
        this.music = this.ctx.createGain();
        this.fx.connect(out);
        this.music.connect(out);
        this.apply();
        this.nextAt = this.ctx.currentTime + 0.1;
        this.timer = window.setInterval(() => this.schedule(), 200);
      }
      if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
    } catch {
      this.ctx = null;
    }
  }

  suspend(): void {
    void this.ctx?.suspend().catch(() => {});
  }

  resume(): void {
    if (this.ctx && !document.hidden) void this.ctx.resume().catch(() => {});
  }

  configure(sound: boolean, music: boolean): void {
    this.on = { sound, music };
    this.apply();
  }

  private apply(): void {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.fx.gain.setTargetAtTime(this.on.sound ? 0.5 : 0, t, 0.03);
    this.music.gain.setTargetAtTime(this.on.music ? (this.calm ? 0.1 : 0.2) : 0, t, 0.3);
  }

  setWorld(w: number): void {
    this.world = w;
  }

  /** Quieter music behind menus and pauses. */
  setCalm(calm: boolean): void {
    this.calm = calm;
    this.apply();
  }

  private freq(degree: number, octave = 0): number {
    const s = SCALES[this.world];
    const n = s.steps.length;
    const step = s.steps[((degree % n) + n) % n] + 12 * (Math.floor(degree / n) + octave);
    return s.root * 2 ** (step / 12);
  }

  private tone(f: number, at: number, dur: number, vol: number, type: OscillatorType, out: AudioNode, slide = 0): void {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, at);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + dur + 0.02);
  }

  private bell(f: number, at: number, vol: number, dur = 0.7): void {
    this.tone(f, at, dur, vol, 'sine', this.fx);
    this.tone(f * 2.01, at, dur * 0.5, vol * 0.35, 'sine', this.fx);
    this.tone(f * 3.98, at, dur * 0.2, vol * 0.16, 'sine', this.fx);
  }

  private ready(): boolean {
    return !!this.ctx && this.ctx.state === 'running' && this.on.sound;
  }

  /** Each catch climbs the scale with your flow, so a good streak plays a melody. */
  catch(flow: number, station: boolean): void {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime;
    const climb = [0, 2, 1, 3, 2, 4, 3, 5, 4, 6, 5, 7];
    const d = flow <= climb.length ? climb[Math.max(0, flow - 1)] : 4 + (flow % 4);
    this.bell(this.freq(d, 1), t, station ? 0.5 : 0.36);
    if (station) {
      this.bell(this.freq(d + 2, 1), t + 0.09, 0.34);
      this.bell(this.freq(d + 4, 1), t + 0.18, 0.34, 1.1);
    }
  }

  play(name: Sfx): void {
    if (!this.ready()) return;
    const t = this.ctx!.currentTime;
    const fx = this.fx;
    switch (name) {
      case 'launch': this.tone(420, t, 0.12, 0.1, 'triangle', fx, 1.9); break;
      case 'perfect': this.bell(this.freq(9, 1), t + 0.06, 0.16, 0.5); break;
      case 'pollen':
        this.pollenRun = t - this.pollenAt < 0.5 ? this.pollenRun + 1 : 0;
        this.pollenAt = t;
        this.tone(this.freq(5 + (this.pollenRun % 6), 1), t, 0.11, 0.13, 'triangle', fx);
        break;
      case 'power': [0, 2, 4].forEach((d, k) => this.tone(this.freq(d, 1), t + k * 0.06, 0.25, 0.2, 'triangle', fx)); break;
      case 'hurt': this.tone(210, t, 0.4, 0.4, 'triangle', fx, 0.4); this.tone(105, t, 0.45, 0.3, 'sine', fx, 0.5); break;
      case 'station': this.tone(this.freq(0, -1), t, 0.9, 0.25, 'sine', fx); break;
      case 'win': [0, 2, 4, 5, 7].forEach((d, k) => this.bell(this.freq(d, 1), t + k * 0.11, 0.34, 1)); break;
      case 'lose': [4, 2, 0].forEach((d, k) => this.tone(this.freq(d, 0), t + k * 0.16, 0.5, 0.26, 'triangle', fx)); break;
      case 'flip': this.tone(660, t, 0.07, 0.1, 'square', fx, 0.7); break;
      case 'bounce': this.tone(1500, t, 0.09, 0.16, 'sine', fx, 0.8); break;
      case 'tap': this.tone(520, t, 0.06, 0.12, 'triangle', fx, 1.2); break;
      case 'buy': [0, 4, 7].forEach((d, k) => this.bell(this.freq(d, 1), t + k * 0.07, 0.26)); break;
    }
  }

  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    if (this.nextAt < ctx.currentTime) this.nextAt = ctx.currentTime + 0.05;
    while (this.nextAt < ctx.currentTime + 0.5) {
      if (this.on.music) this.bar(this.nextAt, this.beat);
      this.beat++;
      this.nextAt += 0.36;
    }
  }

  /** A slow pad with sparse plucks; the pattern drifts because its cycles have different lengths. */
  private bar(at: number, b: number): void {
    const chord = [0, 3, 1, 4][Math.floor(b / 16) % 4];
    if (b % 16 === 0) {
      for (const d of [0, 2, 4]) this.tone(this.freq(chord + d, -1), at, 6.2, 0.16, 'sine', this.music);
      this.tone(this.freq(chord, -2), at, 6, 0.26, 'triangle', this.music);
    }
    if ((b * 5) % 8 < 3) {
      const d = chord + [0, 2, 4, 5, 3, 1, 6][(b * 3) % 7];
      this.tone(this.freq(d, 0), at, 0.9, 0.15, 'triangle', this.music);
    }
  }

  dispose(): void {
    clearInterval(this.timer);
  }
}

export const sound = new Sound();
