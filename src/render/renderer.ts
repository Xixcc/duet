import { FOCUS_SLOW, lanternX, hazardX, type Sim } from '../core/sim';
import { CATCH_MARGIN, EDGE } from '../core/flight';
import { W, type Hazard, type Item, type Lantern } from '../core/types';
import { WORLDS } from '../core/worlds';
import type { Skin, Trail } from '../meta/catalog';
import { drawLantern, lampColor } from './lanterns';
import { drawMoth } from './moth';
import { drawDark, drawOwl, Sprites } from './night';
import { PALETTES } from './palette';
import { buildScene, TILE, type Scene } from './scenery';

type Ctx = CanvasRenderingContext2D;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  kind: Trail['kind'] | 'ring' | 'chick';
  spin: number;
}

interface Popup {
  text: string;
  x: number;
  y: number;
  age: number;
  big: boolean;
}

export interface Look {
  skin: Skin;
  trail: Trail;
  aim: boolean;
  contrast: boolean;
  motion: boolean;
}

export class Renderer {
  look: Look;
  /** 0 = full, 1 = lighter, 2 = lightest. Lowered on phones that cannot keep up. */
  quality = 0;
  /** Where the current lantern sits, as a share of the screen height. */
  anchor = 0.62;
  private canvas: HTMLCanvasElement;
  private c: Ctx;
  private scale = 1;
  private h = 700;
  private dpr = 1;
  private cam = 0;
  private scenes = new Map<number, Scene>();
  private glows = new Map<string, HTMLCanvasElement>();
  private parts: Particle[] = [];
  private pops: Popup[] = [];
  private lit = new Map<number, number>();
  private time = 0;
  private world = 0;
  private oldWorld = 0;
  private blend = 1;
  private shake = 0;
  private heading = 0;
  private flap = 0;
  private emit = 0;
  private sim: Sim | null = null;
  /** The flight being raced, or null. */
  ghost: Sim | null = null;
  /** A ribbon at the lantern where the best flight ended. */
  mark: { at: number; text: string } | null = null;
  private sprites = new Sprites();
  private ghostTurn = 0;
  private path: number[] = [];
  private dark = 0;
  private shine = 0;
  private owlY = 0;
  private spark = 0;

  constructor(canvas: HTMLCanvasElement, look: Look) {
    this.canvas = canvas;
    this.c = canvas.getContext('2d', { alpha: false })!;
    this.look = look;
    this.resize();
  }

  resize(): void {
    const box = this.canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    this.dpr = Math.min(window.devicePixelRatio || 1, [2.5, 1.5, 1][this.quality]);
    this.canvas.width = Math.round(box.width * this.dpr);
    this.canvas.height = Math.round(box.height * this.dpr);
    const next = (box.width / W) * this.dpr;
    if (Math.abs(next - this.scale) > 0.01) this.scenes.clear();
    this.scale = next;
    this.h = this.canvas.height / this.scale;
  }

  setQuality(q: number): void {
    if (q === this.quality) return;
    this.quality = q;
    this.resize();
  }

  attach(sim: Sim): void {
    this.sim = sim;
    this.parts = [];
    this.pops = [];
    this.lit.clear();
    this.path = [];
    this.dark = sim.night === 'dark' ? 1 : 0;
    this.shine = 0;
    this.ghost = null;
    this.mark = null;
    this.owlY = sim.lantern.y + 500;
    for (let i = 0; i <= sim.best; i++) this.lit.set(i, 1);
    this.world = this.oldWorld = sim.lantern.world;
    this.blend = 1;
    this.shake = 0;
    this.cam = this.target();
  }

  private target(): number {
    const s = this.sim!;
    let y = s.lantern.y;
    if (s.mode === 'fly') y = Math.min(y, y * 0.45 + s.y * 0.55);
    return y - this.h * this.anchor;
  }

  popup(text: string, x: number, y: number, big = false): void {
    // Keep words on screen and off each other.
    const taken = this.pops.filter((p) => p.age < 0.5).length;
    this.pops.push({ text, x: Math.max(70, Math.min(W - 70, x)), y: y - 34 - taken * 24, age: 0, big });
  }

  burst(x: number, y: number, color: string, n: number, speed = 90): void {
    if (!this.look.motion || this.quality === 2) n = Math.ceil(n / 3);
    for (let k = 0; k < n; k++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      this.add({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, max: 0.4 + Math.random() * 0.4, size: 1.5 + Math.random() * 2, color, kind: 'dust', spin: 0 });
    }
  }

  /** Little moths leaving the line: up to the nest, or off in all directions. */
  flyAway(count: number, home: boolean): void {
    for (let k = 0; k < count; k++) {
      const [x, y] = this.follower(k);
      const a = home ? -Math.PI / 2 + (k - (count - 1) / 2) * 0.3 : Math.random() * Math.PI * 2;
      this.add({ x, y, vx: Math.cos(a) * 170, vy: Math.sin(a) * 170, max: home ? 1.5 : 1, size: 1, color: '', kind: 'chick', spin: a + Math.PI / 2 });
    }
  }

  ring(x: number, y: number, color: string, size: number): void {
    this.add({ x, y, vx: 0, vy: 0, max: 0.5, size, color, kind: 'ring', spin: 0 });
  }

  jolt(): void {
    if (this.look.motion) this.shake = 1;
  }

  private add(p: Omit<Particle, 'life'>): void {
    if (this.parts.length > 220) this.parts.shift();
    this.parts.push({ ...p, life: 0 });
  }

  private scene(w: number): Scene {
    let s = this.scenes.get(w);
    if (!s) {
      // Two scenes are enough for a cross-fade; more would waste memory on older phones.
      if (this.scenes.size > 2) this.scenes.delete([...this.scenes.keys()].find((k) => k !== this.world && k !== this.oldWorld) ?? -1);
      s = buildScene(w, this.scale);
      this.scenes.set(w, s);
    }
    return s;
  }

  /** Paints a little of the next world's scenery each frame, well before it is needed. */
  private prepare(s: Sim): void {
    const ahead = s.course.lanterns[Math.min(s.best + 5, s.course.lanterns.length - 1)].world;
    if (ahead !== this.world && this.blend >= 1) this.scene(ahead).steps.shift()?.();
  }

  private glow(color: string): HTMLCanvasElement {
    let g = this.glows.get(color);
    if (!g) {
      g = document.createElement('canvas');
      g.width = g.height = 128;
      const c = g.getContext('2d')!;
      const grad = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, color + 'cc');
      grad.addColorStop(0.35, color + '55');
      grad.addColorStop(1, color + '00');
      c.fillStyle = grad;
      c.fillRect(0, 0, 128, 128);
      this.glows.set(color, g);
    }
    return g;
  }

  frame(dt: number, moving = true): void {
    const s = this.sim;
    if (!s) return;
    const c = this.c;
    this.time += dt;
    const k = 1 - Math.exp(-dt * 6);
    this.cam += (this.target() - this.cam) * k;
    this.shake = Math.max(0, this.shake - dt * 4);

    if (s.lantern.world !== this.world) {
      this.oldWorld = this.world;
      this.world = s.lantern.world;
      this.blend = 0;
    }
    this.blend = Math.min(1, this.blend + dt / 1.2);
    this.prepare(s);

    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    if (this.blend < 1) this.backdrop(this.oldWorld, 1);
    this.backdrop(this.world, this.blend);

    const sx = Math.sin(this.time * 70) * this.shake * 4;
    c.setTransform(this.scale, 0, 0, this.scale, sx * this.scale, -this.cam * this.scale);

    const { lanterns, gaps } = s.course;
    const from = Math.max(0, s.at - 5);
    const to = Math.min(lanterns.length, s.best + 9);
    const seen = (y: number) => y > this.cam - 90 && y < this.cam + this.h + 90;

    if (WORLDS[this.world].walls) this.glass();
    for (let g = from; g < Math.min(gaps.length, to); g++) if (gaps[g].wind && seen((gaps[g].yTop + gaps[g].yBottom) / 2)) this.wind(gaps[g].wind, gaps[g].yTop, gaps[g].yBottom);
    this.garland(lanterns, from, s);
    const aim = this.look.aim && s.mode === 'orbit' && moving ? s.aim(s.holding ? 0.62 : 0.3) : null;
    const targetIdx = aim?.hit.type === 'catch' ? aim.hit.lantern.i : -1;
    for (let i = from; i < to; i++) if (seen(lanterns[i].y)) this.lantern(lanterns[i], s, i === targetIdx, dt);
    for (let g = from; g < Math.min(gaps.length, to); g++) {
      if (!seen((gaps[g].yTop + gaps[g].yBottom) / 2)) continue;
      for (const it of gaps[g].items) if (!s.taken.has(it.id)) this.item(it, s);
      for (const h of gaps[g].hazards) this.hazard(h, s.t);
    }
    this.nightfall(s, dt);
    for (let g = from; g < Math.min(gaps.length, to); g++) {
      for (const it of gaps[g].items) if (it.kind === 'chick' && !s.taken.has(it.id) && seen(it.y)) this.chick(it.x, it.y, it.id);
    }
    if (this.mark && this.mark.at < lanterns.length && seen(lanterns[this.mark.at].y)) this.record(lanterns[this.mark.at].y);
    if (this.ghost) this.shadow(this.ghost, dt);
    if (aim) this.aimLine(aim.path, s.holding, targetIdx >= 0, aim.hit.type === 'hazard');
    this.particles(dt);
    this.followers(s);
    this.moth(s, dt);
    if (s.owl !== null) this.owl(s, dt);
    this.popups(dt);
  }

  /** Blackout, fair and shine: everything that changes the light of the whole screen. */
  private nightfall(s: Sim, dt: number): void {
    const c = this.c;
    const motion = this.look.motion;
    this.dark += ((s.night === 'dark' ? 1 : 0) - this.dark) * Math.min(1, dt * (s.night === 'dark' ? 5 : 2));
    if (this.dark > 0.02) drawDark(c, s.x, s.y, this.dark * (this.look.contrast ? 0.6 : 0.94));
    if (s.night === 'fair') {
      // Bunting across the top and fireworks behind.
      const top = this.cam + 76;
      c.strokeStyle = 'rgba(255,240,200,0.6)';
      c.lineWidth = 1.2;
      for (let row = 0; row < 2; row++) {
        const sag = (x: number) => top + row * 26 + Math.sin(((x / W) * 2 + row * 0.5) * Math.PI) ** 2 * 15 + (motion ? Math.sin(this.time * 1.6 + x * 0.03) * 2 : 0);
        c.beginPath();
        for (let x = 0; x <= W; x += 18) c.lineTo(x, sag(x));
        c.stroke();
        for (let k = 0; k < 10; k++) {
          const x = 9 + k * 36 + row * 18;
          c.fillStyle = ['#f25f5c', '#ffd166', '#3fb8af', '#fff4d6', '#5b8def'][(k + row * 2) % 5];
          c.beginPath();
          c.moveTo(x - 8, sag(x - 8));
          c.lineTo(x + 8, sag(x + 8));
          c.lineTo(x, sag(x) + 15);
          c.fill();
        }
      }
      this.spark -= dt;
      if (motion && this.spark < 0) {
        this.spark = 0.5 + Math.random() * 0.6;
        const x = 40 + Math.random() * (W - 80);
        const y = this.cam + 60 + Math.random() * this.h * 0.32;
        const color = ['#ffd166', '#ff8f7a', '#8fe3c8', '#c3a6ff'][Math.floor(Math.random() * 4)];
        for (let k = 0; k < 14 && this.quality < 2; k++) {
          const a = (k / 14) * Math.PI * 2;
          this.add({ x, y, vx: Math.cos(a) * 62, vy: Math.sin(a) * 62 + 10, max: 0.9, size: 2, color, kind: 'spark', spin: 0 });
        }
      }
    }
    this.shine += ((s.glow ? 1 : 0) - this.shine) * Math.min(1, dt * 6);
    if (this.shine < 0.02) return;
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = this.shine * 0.5;
    const r = 118 + (motion ? Math.sin(this.time * 6) * 7 : 0);
    c.drawImage(this.glow('#ffcf6b'), s.x - r, s.y - r, r * 2, r * 2);
    // Light leaning in from both edges, so the state is felt without looking at the moth.
    c.globalAlpha = this.shine * 0.42;
    c.drawImage(this.glow('#ffb454'), -96, this.cam, 150, this.h);
    c.drawImage(this.glow('#ffb454'), W - 54, this.cam, 150, this.h);
    c.strokeStyle = '#ffe9b3';
    c.lineWidth = 2;
    c.lineCap = 'round';
    c.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 + this.time * (motion ? 0.8 : 0);
      const r0 = 27 + (k % 2) * 4;
      const r1 = r0 + 9 + (k % 2) * 7;
      c.moveTo(s.x + Math.cos(a) * r0, s.y + Math.sin(a) * r0);
      c.lineTo(s.x + Math.cos(a) * r1, s.y + Math.sin(a) * r1);
    }
    c.globalAlpha = this.shine * 0.8;
    c.stroke();
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
  }

  private chick(x: number, y: number, seed: number): void {
    const c = this.c;
    const pulse = 21 + (this.look.motion ? Math.sin(this.time * 4 + seed) * 3 : 0);
    const bob = this.look.motion ? Math.sin(this.time * 2.6 + seed) * 2 : 0;
    c.globalCompositeOperation = 'lighter';
    c.drawImage(this.glow('#ffd98a'), x - 30, y - 30, 60, 60);
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 0.75;
    c.strokeStyle = '#fff3cf';
    c.lineWidth = 1.5;
    c.setLineDash([3, 4]);
    c.beginPath();
    c.arc(x, y, pulse, 0, 7);
    c.stroke();
    c.setLineDash([]);
    c.globalAlpha = 1;
    this.sprites.chick(c, x, y + bob, Math.sin(this.time * 2 + seed) * 0.25, Math.sin(this.time * 14 + seed) > 0);
  }

  private follower(k: number): [number, number, number] {
    const p = this.path;
    const s = this.sim!;
    const i = p.length - 2 - (k + 1) * 14;
    if (i < 2) return [p[0] ?? s.x, p[1] ?? s.y, 0];
    return [p[i], p[i + 1], Math.atan2(p[i + 1] - p[i - 1], p[i] - p[i - 2]) + Math.PI / 2];
  }

  private followers(s: Sim): void {
    const p = this.path;
    const n = p.length;
    // One point every three units, so the line keeps its spacing at any speed.
    let [x, y] = n ? [p[n - 2], p[n - 1]] : [s.x, s.y];
    const d = Math.hypot(s.x - x, s.y - y);
    if (!n) p.push(x, y);
    for (let k = 1; k * 3 <= d; k++) p.push(x + ((s.x - x) * k * 3) / d, y + ((s.y - y) * k * 3) / d);
    if (p.length > 240) p.splice(0, p.length - 240);
    for (let k = s.carried - 1; k >= 0; k--) {
      const [fx, fy, a] = this.follower(k);
      this.sprites.chick(this.c, fx, fy, a, Math.sin(this.time * 20 + k * 2) > 0);
    }
  }

  private shadow(g: Sim, dt: number): void {
    const want = g.body ? Math.atan2(g.body.vy, g.body.vx) + Math.PI / 2 : g.angle + (g.dir > 0 ? Math.PI : 0);
    this.ghostTurn += Math.atan2(Math.sin(want - this.ghostTurn), Math.cos(want - this.ghostTurn)) * Math.min(1, dt * 18);
    // Off screen it leaves an arrow, so you know whether you lead or trail.
    const y = Math.max(this.cam + 112, Math.min(this.cam + this.h - 44, g.y));
    const c = this.c;
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = 0.5;
    c.drawImage(this.glow('#a9d8ff'), g.x - 24, y - 24, 48, 48);
    c.globalCompositeOperation = 'source-over';
    if (y === g.y) {
      this.sprites.moth(c, this.look.skin, g.x, y, this.ghostTurn, Math.sin(this.time * 16) > 0, 0.5);
      return;
    }
    const up = g.y < y ? -1 : 1;
    c.globalAlpha = 0.85;
    c.fillStyle = '#d9efff';
    c.beginPath();
    c.moveTo(g.x, y + up * 9);
    c.lineTo(g.x - 8, y - up * 5);
    c.lineTo(g.x + 8, y - up * 5);
    c.fill();
    c.globalAlpha = 1;
  }

  private record(y: number): void {
    const c = this.c;
    c.strokeStyle = '#ffd166';
    c.lineWidth = 2;
    c.setLineDash([9, 7]);
    c.globalAlpha = 0.8;
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(W, y);
    c.stroke();
    c.setLineDash([]);
    c.globalAlpha = 1;
    c.font = "800 15px 'Grandstander', sans-serif";
    c.textAlign = 'left';
    const w = c.measureText(this.mark!.text).width;
    c.fillStyle = '#ffd166';
    c.fillRect(0, y - 24, w + 18, 21);
    c.fillStyle = '#3a2620';
    c.fillText(this.mark!.text, 8, y - 8);
  }

  private owl(s: Sim, dt: number): void {
    const c = this.c;
    const near = Math.max(0, Math.min(1, 1 - (s.owl! - s.lantern.y - 54) / 286));
    this.owlY += (s.owl! + 34 - this.owlY) * Math.min(1, dt * 7);
    const floor = this.cam + this.h;
    // A shadow climbs from the bottom edge before the owl itself is in view.
    const g = c.createLinearGradient(0, floor - 70 - near * 210, 0, floor);
    g.addColorStop(0, 'rgba(70,14,26,0)');
    g.addColorStop(1, `rgba(70,14,26,${0.35 + near * 0.5})`);
    c.fillStyle = g;
    c.fillRect(0, floor - 70 - near * 210, W, 70 + near * 210);
    const x = W / 2 + (s.x - W / 2) * 0.55 + (this.look.motion ? Math.sin(this.time * 1.2) * 10 : 0);
    // Its ears and eyes always peek over the edge.
    drawOwl(c, x, Math.min(this.owlY, floor - 14), this.time, near, s.glow > 0);
  }

  private backdrop(world: number, alpha: number): void {
    const c = this.c;
    const p = PALETTES[world];
    const { width, height } = this.canvas;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = alpha;
    const g = c.createLinearGradient(0, 0, 0, height);
    g.addColorStop(0, p.sky[0]);
    g.addColorStop(0.55, p.sky[1]);
    g.addColorStop(1, p.sky[2]);
    c.fillStyle = g;
    c.fillRect(0, 0, width, height);
    // One moon (a sun at dawn) that hangs still.
    const r = 30 * this.scale;
    c.globalAlpha = alpha * (world === 4 ? 0.9 : 0.75);
    c.fillStyle = world === 4 ? '#ffe2a8' : p.star;
    c.beginPath();
    c.arc(width * (world % 2 ? 0.24 : 0.77), height * 0.2, r, 0, 7);
    c.fill();
    if (world !== 4) {
      c.fillStyle = p.sky[0];
      c.beginPath();
      c.arc(width * (world % 2 ? 0.24 : 0.77) + r * 0.42, height * 0.2 - r * 0.2, r * 0.86, 0, 7);
      c.fill();
    }
    c.globalAlpha = alpha * (this.look.contrast ? 0.35 : 1);
    const scene = this.scene(world);
    while (scene.steps.length) scene.steps.shift()!();
    for (const { img, depth } of scene.layers) {
      const tile = TILE * this.scale;
      let y = (-this.cam * depth * this.scale) % tile;
      if (y > 0) y -= tile;
      for (; y < height; y += tile) c.drawImage(img, 0, y, width, tile);
    }
    c.globalAlpha = 1;
  }

  private glass(): void {
    const c = this.c;
    c.fillStyle = 'rgba(255,255,255,0.16)';
    c.fillRect(0, this.cam, EDGE - 3, this.h);
    c.fillRect(W - EDGE + 3, this.cam, EDGE - 3, this.h);
    c.fillStyle = 'rgba(255,255,255,0.55)';
    c.fillRect(EDGE - 3, this.cam, 1.2, this.h);
    c.fillRect(W - EDGE + 1.8, this.cam, 1.2, this.h);
  }

  private wind(wind: number, top: number, bottom: number): void {
    const c = this.c;
    const dir = Math.sign(wind);
    c.strokeStyle = '#ffffff';
    c.lineWidth = 1.8;
    c.lineCap = 'round';
    for (let k = 0; k < 6; k++) {
      const len = 26 + (k % 3) * 14;
      const run = W + 120;
      const x = ((((this.time * (this.look.motion ? 0.5 : 0.1) * wind * dir + k * 97) % run) + run) % run) - 60;
      const px = dir > 0 ? x : W - x;
      const y = bottom + ((top - bottom) * (k + 0.7)) / 6.4;
      c.globalAlpha = 0.42;
      c.beginPath();
      c.moveTo(px - dir * len, y);
      c.quadraticCurveTo(px - dir * len * 0.4, y - 5, px, y);
      c.moveTo(px - dir * 6, y - 5);
      c.lineTo(px, y);
      c.lineTo(px - dir * 6, y + 4);
      c.stroke();
    }
    c.globalAlpha = 1;
  }

  /** The string of lights you leave behind. */
  private garland(ls: Lantern[], from: number, s: Sim): void {
    const c = this.c;
    c.lineWidth = 1.4;
    c.strokeStyle = 'rgba(255,240,200,0.45)';
    for (let i = from; i < s.at; i++) {
      const a = ls[i];
      const b = ls[i + 1];
      const ax = lanternX(a, s.t);
      const bx = lanternX(b, s.t);
      const mx = (ax + bx) / 2 + (bx > ax ? -22 : 22);
      const my = (a.y + b.y) / 2 + 12;
      c.beginPath();
      c.moveTo(ax, a.y);
      c.quadraticCurveTo(mx, my, bx, b.y);
      c.stroke();
      for (let k = 1; k < 6; k++) {
        const t = k / 6;
        const x = (1 - t) ** 2 * ax + 2 * t * (1 - t) * mx + t * t * bx;
        const y = (1 - t) ** 2 * a.y + 2 * t * (1 - t) * my + t * t * b.y;
        c.fillStyle = PALETTES[b.world].lamps[k % PALETTES[b.world].lamps.length];
        c.beginPath();
        c.arc(x, y + 2, 2.3, 0, 7);
        c.fill();
      }
    }
  }

  private lantern(l: Lantern, s: Sim, targeted: boolean, dt: number): void {
    const c = this.c;
    const x = lanternX(l, s.t);
    const here = l.i === s.at && s.mode === 'orbit';
    let want = l.i <= s.best ? 1 : 0;
    if (l.kind === 'fading' && here) want = Math.max(0.08, 1 - s.dwell / l.timer);
    const lit = (this.lit.get(l.i) ?? 0) + (want - (this.lit.get(l.i) ?? 0)) * Math.min(1, dt * 8);
    this.lit.set(l.i, lit);
    const color = lampColor(l);
    const ink = this.look.contrast ? '#ffffff' : color;
    const past = l.i < s.at;

    c.globalAlpha = 0.25 + lit * 0.75;
    c.globalCompositeOperation = 'lighter';
    const g = (l.r + 40) * (0.8 + lit * 0.45 + Math.sin(this.time * 3 + l.i) * 0.03);
    c.drawImage(this.glow(color), x - g, l.y - g, g * 2, g * 2);
    c.globalCompositeOperation = 'source-over';

    if (l.amp) {
      c.globalAlpha = 0.5;
      c.strokeStyle = '#ffffff';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(l.x - l.amp, l.y);
      c.lineTo(l.x + l.amp, l.y);
      c.moveTo(l.x - l.amp, l.y - 5);
      c.lineTo(l.x - l.amp, l.y + 5);
      c.moveTo(l.x + l.amp, l.y - 5);
      c.lineTo(l.x + l.amp, l.y + 5);
      c.stroke();
    }

    if (!past) {
      // Soft disc = where the light will catch you, line = the orbit itself.
      c.globalAlpha = targeted ? 0.3 : 0.1;
      c.fillStyle = targeted ? '#ffffff' : ink;
      c.beginPath();
      c.arc(x, l.y, l.r + CATCH_MARGIN, 0, 7);
      c.fill();
      c.globalAlpha = targeted || here ? 0.95 : 0.6;
      c.strokeStyle = targeted ? '#ffffff' : ink;
      c.lineWidth = this.look.contrast || targeted ? 2.6 : 1.7;
      c.setLineDash(l.kind === 'station' ? [] : [5, 6]);
      c.beginPath();
      c.arc(x, l.y, l.r, 0, 7);
      c.stroke();
      c.setLineDash([]);
      if (l.kind === 'station') {
        c.lineWidth = 1.4;
        c.beginPath();
        c.arc(x, l.y, l.r + 7, 0, 7);
        c.stroke();
      }
      c.globalAlpha = 1;
      if (l.kind === 'fading') {
        const left = here ? 1 - s.dwell / l.timer : 1;
        c.strokeStyle = left < 0.35 ? '#ff6b4a' : '#ffffff';
        c.lineWidth = 4;
        c.beginPath();
        c.arc(x, l.y, 25, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
        c.stroke();
      } else if (l.kind === 'swift' || l.kind === 'reversing') {
        c.strokeStyle = '#ffffff';
        c.lineWidth = 2.2;
        c.lineCap = 'round';
        const dir = here ? s.dir : 1;
        const warn = l.kind === 'reversing' && here && l.timer - s.dwell < 0.6;
        c.globalAlpha = warn ? 0.4 + 0.6 * Math.abs(Math.sin(this.time * 16)) : 0.85;
        const turn = l.kind === 'swift' ? this.time * 3.4 * dir : 0;
        for (let k = 0; k < 3; k++) {
          const a = turn + (k * Math.PI * 2) / 3;
          this.chevron(x, l.y, 26, a, dir);
          if (l.kind === 'reversing') this.chevron(x, l.y, 26, a + 0.5, -dir);
        }
      }
    }
    c.save();
    c.globalAlpha = past ? 0.85 : 1;
    c.translate(x, l.y);
    if (this.look.motion) c.rotate(Math.sin(this.time * 1.3 + l.i * 1.7) * 0.06);
    const size = l.kind === 'station' ? 1.3 : 0.98;
    c.scale(size, size);
    drawLantern(c, l.world, color, lit, this.time);
    c.restore();
    c.globalAlpha = 1;
  }

  private chevron(x: number, y: number, r: number, a: number, dir: number): void {
    const c = this.c;
    c.beginPath();
    c.moveTo(x + Math.cos(a - dir * 0.17) * (r - 4), y + Math.sin(a - dir * 0.17) * (r - 4));
    c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    c.lineTo(x + Math.cos(a - dir * 0.17) * (r + 4), y + Math.sin(a - dir * 0.17) * (r + 4));
    c.stroke();
  }

  private item(it: Item, s: Sim): void {
    if (it.kind === 'chick') return;
    const c = this.c;
    const p = s.itemPos(it);
    const y = p.y + (this.look.motion ? Math.sin(this.time * 3 + it.id) * 1.5 : 0);
    if (it.kind === 'pollen') {
      this.sprites.pollen(c, p.x, y, it.id % 5, this.look.contrast);
      return;
    }
    const color = it.kind === 'shield' ? '#8fd3ff' : it.kind === 'light' ? '#ff8f7a' : '#c3a6ff';
    c.globalCompositeOperation = 'lighter';
    c.drawImage(this.glow(color), p.x - 26, y - 26, 52, 52);
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#fffaf0';
    c.strokeStyle = color;
    c.lineWidth = 2.5;
    c.beginPath();
    c.arc(p.x, y, 12, 0, 7);
    c.fill();
    c.stroke();
    this.powerGlyph(it.kind, p.x, y, '#15302f');
  }

  private powerGlyph(kind: Item['kind'], x: number, y: number, ink: string): void {
    const c = this.c;
    c.fillStyle = ink;
    c.strokeStyle = ink;
    c.lineCap = 'butt';
    c.beginPath();
    if (kind === 'shield') {
      c.moveTo(x, y - 7);
      c.lineTo(x + 6, y - 4);
      c.quadraticCurveTo(x + 6, y + 4, x, y + 7);
      c.quadraticCurveTo(x - 6, y + 4, x - 6, y - 4);
      c.fill();
    } else if (kind === 'light') {
      c.moveTo(x, y - 7);
      c.bezierCurveTo(x + 8, y + 1, x + 4, y + 7, x, y + 7);
      c.bezierCurveTo(x - 4, y + 7, x - 8, y + 1, x, y - 7);
      c.fill();
    } else {
      c.lineWidth = 3.4;
      c.moveTo(x - 4.5, y - 6);
      c.lineTo(x - 4.5, y + 1);
      c.arc(x, y + 1, 4.5, Math.PI, 0, true);
      c.lineTo(x + 4.5, y - 6);
      c.stroke();
    }
  }

  private hazard(h: Hazard, t: number): void {
    const c = this.c;
    const x = hazardX(h, t);
    if (h.kind === 'web') {
      const r = h.r + 3;
      c.fillStyle = 'rgba(20,12,24,0.55)';
      c.beginPath();
      c.arc(x, h.y, r, 0, 7);
      c.fill();
      c.strokeStyle = '#ffffff';
      c.lineWidth = this.look.contrast ? 2 : 1.3;
      c.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2 + 0.2;
        c.moveTo(x, h.y);
        c.lineTo(x + Math.cos(a) * (r + 5), h.y + Math.sin(a) * (r + 5));
      }
      for (const q of [0.4, 0.72, 1]) {
        for (let k = 0; k <= 8; k++) {
          const a = (k / 8) * Math.PI * 2 + 0.2;
          const px = x + Math.cos(a) * r * q;
          const py = h.y + Math.sin(a) * r * q;
          const m = a - Math.PI / 8;
          if (k === 0) c.moveTo(px, py);
          else c.quadraticCurveTo(x + Math.cos(m) * r * q * 0.8, h.y + Math.sin(m) * r * q * 0.8, px, py);
        }
      }
      c.stroke();
      c.fillStyle = '#ff5a4a';
      c.beginPath();
      c.arc(x, h.y, 3.6, 0, 7);
      c.fill();
      return;
    }
    // Its path, so the crossing can be read at a glance.
    c.globalAlpha = 0.3;
    c.strokeStyle = '#ff8a7a';
    c.lineWidth = 1.4;
    c.setLineDash([3, 7]);
    c.beginPath();
    c.moveTo(h.x - h.amp, h.y);
    c.lineTo(h.x + h.amp, h.y);
    c.stroke();
    c.setLineDash([]);
    c.globalAlpha = 1;
    const beat = Math.sin(this.time * 13) * 5;
    c.fillStyle = '#1b1020';
    c.strokeStyle = '#ff8a7a';
    c.lineWidth = 1.6;
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(x, h.y - 5);
    c.quadraticCurveTo(x + 9, h.y - 10 - beat, x + 19, h.y - 3 - beat);
    c.quadraticCurveTo(x + 14, h.y - 1, x + 12, h.y + 5);
    c.quadraticCurveTo(x + 7, h.y + 1, x, h.y + 9);
    c.quadraticCurveTo(x - 7, h.y + 1, x - 12, h.y + 5);
    c.quadraticCurveTo(x - 14, h.y - 1, x - 19, h.y - 3 - beat);
    c.quadraticCurveTo(x - 9, h.y - 10 - beat, x, h.y - 5);
    c.fill();
    c.stroke();
    c.beginPath();
    c.moveTo(x - 5, h.y - 4);
    c.lineTo(x - 4, h.y - 11);
    c.lineTo(x, h.y - 6);
    c.lineTo(x + 4, h.y - 11);
    c.lineTo(x + 5, h.y - 4);
    c.fill();
    c.fillStyle = '#ffd166';
    c.fillRect(x - 3, h.y - 4, 2, 2);
    c.fillRect(x + 1, h.y - 4, 2, 2);
  }

  private aimLine(path: number[], strong: boolean, hit: boolean, bad: boolean): void {
    const c = this.c;
    c.fillStyle = bad ? '#ff6b4a' : '#ffffff';
    const n = path.length / 2;
    for (let k = 1; k < n; k++) {
      c.globalAlpha = (strong ? 0.95 : 0.55) * (hit ? 1 : 1 - (k / n) * 0.7);
      c.beginPath();
      c.arc(path[k * 2], path[k * 2 + 1], (strong ? 2.6 : 1.9) * (1 - (k / n) * 0.35), 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
  }

  private moth(s: Sim, dt: number): void {
    const c = this.c;
    let want: number;
    if (s.body) want = Math.atan2(s.body.vy, s.body.vx) + Math.PI / 2;
    else if (s.mode === 'orbit') want = s.angle + (s.dir > 0 ? Math.PI : 0);
    else want = Math.sin(this.time * 9) * 0.6;
    const turn = Math.atan2(Math.sin(want - this.heading), Math.cos(want - this.heading));
    this.heading += turn * Math.min(1, dt * 18);
    this.flap += dt * (s.mode === 'fly' ? 26 : s.slowed ? 14 * FOCUS_SLOW : 13);

    const kind = this.look.trail.kind;
    this.emit += dt * (s.mode === 'fly' ? 70 : 16) * (this.look.motion ? [1, 0.6, 0.35][this.quality] : 0.35);
    while (this.emit > 1 && s.mode !== 'over') {
      this.emit -= 1;
      const { colors } = this.look.trail;
      this.add({
        x: s.x + (Math.random() - 0.5) * 6, y: s.y + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 14, vy: kind === 'spark' ? -12 : 14 * Math.random(),
        max: kind === 'ribbon' ? 0.45 : 0.75, size: kind === 'petal' ? 3.4 : kind === 'ribbon' ? 4 : 2,
        color: colors[Math.floor(Math.random() * colors.length)], kind, spin: Math.random() * 6,
      });
    }

    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = 0.6;
    c.drawImage(this.glow('#fff0c0'), s.x - 30, s.y - 30, 60, 60);
    c.globalCompositeOperation = 'source-over';
    c.globalAlpha = 1;
    if (s.magnet > 0) {
      c.strokeStyle = '#c3a6ff';
      c.globalAlpha = Math.min(1, s.magnet) * 0.6;
      c.lineWidth = 1.6;
      c.setLineDash([2, 6]);
      c.beginPath();
      c.arc(s.x, s.y, 50, this.time, this.time + 6.3);
      c.stroke();
      c.setLineDash([]);
      c.globalAlpha = 1;
    }
    drawMoth(c, this.look.skin, s.x, s.y, this.heading, 0.5 + 0.5 * Math.sin(this.flap), 1.04);
    if (s.shield) {
      c.strokeStyle = '#8fd3ff';
      c.fillStyle = 'rgba(143,211,255,0.18)';
      c.lineWidth = 2.2;
      c.beginPath();
      c.arc(s.x, s.y, 22, 0, 7);
      c.fill();
      c.stroke();
    }
    if (s.holding && s.mode === 'orbit') {
      c.lineWidth = 3.4;
      c.lineCap = 'round';
      c.strokeStyle = 'rgba(0,0,0,0.35)';
      c.beginPath();
      c.arc(s.x, s.y, 28, 0, 7);
      c.stroke();
      c.strokeStyle = s.focus < 0.3 ? '#ff6b4a' : '#ffffff';
      c.beginPath();
      c.arc(s.x, s.y, 28, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.001, s.focus));
      c.stroke();
    }
  }

  private particles(dt: number): void {
    const c = this.c;
    this.parts = this.parts.filter((p) => (p.life += dt) < p.max);
    for (const p of this.parts) {
      const k = p.life / p.max;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      c.globalAlpha = 1 - k;
      if (p.kind === 'chick') {
        this.sprites.chick(c, p.x, p.y, p.spin, Math.sin(this.time * 24 + p.spin) > 0, 1 - k * k);
        continue;
      }
      if (p.kind === 'ring') {
        c.strokeStyle = p.color;
        c.lineWidth = 3 * (1 - k);
        c.beginPath();
        c.arc(p.x, p.y, p.size * (0.7 + k * 0.6), 0, 7);
        c.stroke();
        continue;
      }
      c.fillStyle = p.color;
      if (p.kind === 'petal') {
        c.save();
        c.translate(p.x, p.y);
        c.rotate(p.spin + k * 4);
        c.beginPath();
        c.ellipse(0, 0, p.size, p.size * 0.5, 0, 0, 7);
        c.fill();
        c.restore();
      } else if (p.kind === 'spark') {
        c.fillRect(p.x - 0.8, p.y - p.size, 1.6, p.size * 2);
        c.fillRect(p.x - p.size, p.y - 0.8, p.size * 2, 1.6);
      } else {
        c.beginPath();
        c.arc(p.x, p.y, p.size * (1 - k * 0.6), 0, 7);
        c.fill();
      }
    }
    c.globalAlpha = 1;
  }

  private popups(dt: number): void {
    const c = this.c;
    this.pops = this.pops.filter((p) => (p.age += dt) < 1.1);
    c.textAlign = 'center';
    c.lineJoin = 'round';
    for (const p of this.pops) {
      const k = p.age / 1.1;
      c.globalAlpha = k > 0.6 ? (1 - k) / 0.4 : 1;
      c.font = `800 ${p.big ? 27 : 19}px 'Grandstander', sans-serif`;
      const y = p.y - (this.look.motion ? 24 * (1 - (1 - k) ** 3) : 0);
      const half = Math.min(W / 2, c.measureText(p.text).width / 2 + 8);
      const x = Math.max(half, Math.min(W - half, p.x));
      c.lineWidth = 5;
      c.strokeStyle = 'rgba(16,14,26,0.8)';
      c.strokeText(p.text, x, y);
      c.fillStyle = '#fff3cf';
      c.fillText(p.text, x, y);
    }
    c.globalAlpha = 1;
  }
}
