import { FOCUS_SLOW, lanternX, hazardX, type Sim } from '../core/sim';
import { CATCH_MARGIN, EDGE } from '../core/flight';
import { W, type Hazard, type Item, type Lantern } from '../core/types';
import { WORLDS } from '../core/worlds';
import type { Skin, Trail } from '../meta/catalog';
import { drawLantern, lampColor } from './lanterns';
import { drawMoth } from './moth';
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
  kind: Trail['kind'] | 'ring';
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
    if (aim) this.aimLine(aim.path, s.holding, targetIdx >= 0, aim.hit.type === 'hazard');
    this.particles(dt);
    this.moth(s, dt);
    this.popups(dt);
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
    const c = this.c;
    const p = s.itemPos(it);
    const y = p.y + (this.look.motion ? Math.sin(this.time * 3 + it.id) * 1.5 : 0);
    if (it.kind === 'pollen') {
      c.fillStyle = '#ffe48a';
      c.strokeStyle = this.look.contrast ? '#000000' : '#a8641e';
      c.lineWidth = 1.2;
      c.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + it.id;
        c.moveTo(p.x + Math.cos(a) * 3 + 2.6, y + Math.sin(a) * 3);
        c.arc(p.x + Math.cos(a) * 3, y + Math.sin(a) * 3, 2.6, 0, 7);
      }
      c.stroke();
      c.fill();
      c.fillStyle = '#e07b39';
      c.beginPath();
      c.arc(p.x, y, 2, 0, 7);
      c.fill();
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
      c.lineWidth = 5;
      c.strokeStyle = 'rgba(16,14,26,0.8)';
      c.strokeText(p.text, p.x, y);
      c.fillStyle = '#fff3cf';
      c.fillText(p.text, p.x, y);
    }
    c.globalAlpha = 1;
  }
}
