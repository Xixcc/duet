import { Rng } from '../core/rng';
import { W } from '../core/types';
import { PALETTES } from './palette';

type Ctx = CanvasRenderingContext2D;
/** Height of one repeating strip of scenery, in world units. */
export const TILE = 900;

export interface Scene {
  /** Painting still to do; run one per frame ahead of time so nothing stutters. */
  steps: Step[];
  layers: { img: HTMLCanvasElement; depth: number }[];
}

type Step = () => void;

/** Queues the painting of one layer. Three passes, so shapes crossing the seam wrap around. */
function strip(steps: Step[], scale: number, paint: (c: Ctx) => void): HTMLCanvasElement {
  const img = document.createElement('canvas');
  img.width = Math.ceil(W * scale);
  img.height = Math.ceil(TILE * scale);
  const c = img.getContext('2d')!;
  for (const dy of [-TILE, 0, TILE]) {
    steps.push(() => {
      c.setTransform(scale, 0, 0, scale, 0, dy * scale);
      paint(c);
    });
  }
  return img;
}

function leaf(c: Ctx, x: number, y: number, a: number, len: number, w: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(len * 0.45, -w, len, 0);
  c.quadraticCurveTo(len * 0.45, w, 0, 0);
  c.fill();
  c.restore();
}

function branch(c: Ctx, rng: Rng, side: number, y: number, len: number, size: number): void {
  const x0 = side < 0 ? -10 : W + 10;
  const dir = -side;
  const lift = rng.range(-50, 30);
  c.lineWidth = size * 0.16;
  c.beginPath();
  c.moveTo(x0, y);
  c.quadraticCurveTo(x0 + dir * len * 0.5, y + lift * 0.2, x0 + dir * len, y + lift);
  c.stroke();
  const n = Math.round(len / 13);
  for (let k = 1; k <= n; k++) {
    const t = k / n;
    const bx = x0 + dir * len * t;
    const by = y + lift * t * t;
    const a = dir > 0 ? 0 : Math.PI;
    const s = size * (1.15 - t * 0.5);
    leaf(c, bx, by, a + rng.range(0.5, 1.1), s, s * 0.32);
    leaf(c, bx, by, a - rng.range(0.5, 1.1), s, s * 0.32);
  }
}

function garden(c: Ctx, seed: number, color: string, reach: number, size: number): void {
  const rng = new Rng(seed);
  c.fillStyle = color;
  c.strokeStyle = color;
  c.lineCap = 'round';
  for (let k = 0; k < 7; k++) branch(c, rng, k % 2 ? 1 : -1, (k + rng.range(0.2, 0.8)) * (TILE / 7), rng.range(0.6, 1) * reach, size);
}

/** Solid at the top, gone at the bottom, so terraces melt into the sky instead of ending in a line. */
function fade(c: Ctx, color: string, top: number, bottom: number): CanvasGradient {
  const g = c.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, color);
  g.addColorStop(0.35, color);
  g.addColorStop(1, color + '00');
  return g;
}

function dome(c: Ctx, x: number, y: number, w: number, h: number, color: string): void {
  c.fillStyle = fade(c, color, y - w * 0.86, y + h);
  c.fillRect(x - w / 2, y, w, h);
  c.beginPath();
  c.moveTo(x - w * 0.56, y + 1);
  c.bezierCurveTo(x - w * 0.62, y - w * 0.5, x - w * 0.1, y - w * 0.55, x, y - w * 0.86);
  c.bezierCurveTo(x + w * 0.1, y - w * 0.55, x + w * 0.62, y - w * 0.5, x + w * 0.56, y + 1);
  c.fill();
}

function bazaar(c: Ctx, seed: number, color: string, near: boolean, lamps: string[]): void {
  const rng = new Rng(seed);
  c.fillStyle = color;
  if (!near) {
    for (let k = 0; k < 5; k++) {
      const y = k * (TILE / 5) + rng.range(20, 60);
      dome(c, rng.range(20, 90), y + 20, rng.range(60, 100), 170, color);
      dome(c, rng.range(260, 340), y + rng.range(60, 110), rng.range(50, 90), 170, color);
    }
    return;
  }
  // Awnings with scalloped hems, and strings of small lights between the stalls.
  for (let k = 0; k < 6; k++) {
    const side = k % 2 ? 1 : -1;
    const y = k * (TILE / 6) + rng.range(0, 40);
    const w = rng.range(50, 84);
    c.fillStyle = color;
    c.save();
    c.translate(side < 0 ? 0 : W, y);
    c.scale(-side, 1);
    c.beginPath();
    c.moveTo(-4, -34);
    c.lineTo(w, 0);
    for (let s = 0; s < 5; s++) c.arc(w - (s + 0.5) * (w / 5), 0, w / 10, 0, Math.PI);
    c.lineTo(-4, 0);
    c.fill();
    c.restore();
    c.strokeStyle = color;
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(side < 0 ? w - 2 : W - w + 2, y);
    c.quadraticCurveTo(W / 2, y + 66, side < 0 ? W : 0, y + 30);
    c.stroke();
    for (let s = 1; s < 8; s++) {
      const t = s / 8;
      const ax = side < 0 ? w - 2 : W - w + 2;
      const bx = side < 0 ? W : 0;
      const px = (1 - t) ** 2 * ax + 2 * t * (1 - t) * (W / 2) + t * t * bx;
      const py = (1 - t) ** 2 * y + 2 * t * (1 - t) * (y + 66) + t * t * (y + 30);
      c.globalAlpha = 0.35;
      c.fillStyle = lamps[s % lamps.length];
      c.beginPath();
      c.arc(px, py + 4, 2.6, 0, 7);
      c.fill();
      c.globalAlpha = 1;
    }
  }
}

function harbor(c: Ctx, seed: number, color: string, near: boolean): void {
  const rng = new Rng(seed);
  c.fillStyle = color;
  c.strokeStyle = color;
  if (!near) {
    // Hills with windows across the water, repeating in terraces.
    for (let k = 0; k < 4; k++) {
      const y = k * (TILE / 4) + 60;
      c.fillStyle = fade(c, color, y - 33, y + 150);
      c.beginPath();
      c.moveTo(-5, y + 150);
      for (let x = -5; x <= W + 5; x += 10) c.lineTo(x, y + Math.sin(x * 0.017 + k * 2) * 26 + Math.sin(x * 0.05 + k) * 7);
      c.lineTo(W + 5, y + 150);
      c.fill();
      c.fillStyle = '#ffe08a';
      c.globalAlpha = 0.3;
      for (let w = 0; w < 16; w++) c.fillRect(rng.range(8, W - 10), y + rng.range(40, 84), 3, 4);
      c.globalAlpha = 1;
    }
    return;
  }
  for (let k = 0; k < 4; k++) {
    const side = k % 2 ? 1 : -1;
    const y = (k + 0.5) * (TILE / 4);
    const x = side < 0 ? rng.range(14, 34) : W - rng.range(14, 34);
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(x, y - 120);
    c.lineTo(x, y + 120);
    c.stroke();
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x - 46, y - 50);
    c.lineTo(x + 46, y - 50);
    c.stroke();
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(x, y - 118);
    c.lineTo(x - side * 100, y + 110);
    c.moveTo(x, y - 118);
    c.lineTo(x + 46, y - 50);
    c.moveTo(x, y - 118);
    c.lineTo(x - 46, y - 50);
    c.stroke();
    // Furled sail
    c.beginPath();
    c.ellipse(x, y - 44, 42, 7, 0, 0, 7);
    c.fill();
    c.beginPath();
    c.moveTo(x, y - 118);
    c.lineTo(x - side * 26, y - 110);
    c.lineTo(x, y - 102);
    c.fill();
  }
}

function pine(c: Ctx, x: number, y: number, h: number): void {
  c.beginPath();
  c.moveTo(x, y - h);
  for (let k = 1; k <= 4; k++) {
    const w = h * 0.11 * k;
    c.lineTo(x + w, y - h + (h * k) / 4);
    c.lineTo(x + w * 0.45, y - h + (h * k) / 4 - 2);
  }
  for (let k = 4; k >= 1; k--) {
    const w = h * 0.11 * k;
    c.lineTo(x - w * 0.45, y - h + (h * k) / 4 - 2);
    c.lineTo(x - w, y - h + (h * k) / 4);
  }
  c.fill();
}

function mountain(c: Ctx, seed: number, color: string, near: boolean): void {
  const rng = new Rng(seed);
  if (!near) {
    for (let k = 0; k < 3; k++) {
      const y = k * (TILE / 3) + 120;
      const px = rng.range(90, 270);
      c.fillStyle = fade(c, color, y - 60, y + 160);
      c.beginPath();
      c.moveTo(-10, y + 160);
      c.lineTo(px - 110, y + 40);
      c.lineTo(px - 60, y + 58);
      c.lineTo(px, y - 60);
      c.lineTo(px + 70, y + 46);
      c.lineTo(px + 110, y + 24);
      c.lineTo(W + 10, y + 160);
      c.fill();
      c.fillStyle = '#ffffff';
      c.globalAlpha = 0.4;
      c.beginPath();
      c.moveTo(px, y - 60);
      c.lineTo(px + 27, y - 19);
      c.lineTo(px + 10, y - 26);
      c.lineTo(px, y - 10);
      c.lineTo(px - 13, y - 24);
      c.lineTo(px - 27, y - 7);
      c.fill();
      c.globalAlpha = 1;
    }
    return;
  }
  c.fillStyle = color;
  for (let k = 0; k < 5; k++) {
    const side = k % 2 ? 1 : -1;
    const y = (k + 0.7) * (TILE / 5);
    const x0 = side < 0 ? 0 : W;
    c.beginPath();
    c.moveTo(x0, y - 20);
    c.quadraticCurveTo(x0 - side * 60, y - 12, x0 - side * 86, y + 26);
    c.quadraticCurveTo(x0 - side * 30, y + 30, x0, y + 70);
    c.fill();
    pine(c, x0 - side * rng.range(12, 22), y - 8, rng.range(70, 104));
    pine(c, x0 - side * rng.range(40, 54), y + 4, rng.range(44, 66));
  }
}

function clouds(c: Ctx, seed: number, color: string, n: number, size: number): void {
  const rng = new Rng(seed);
  c.fillStyle = color;
  for (let k = 0; k < n; k++) {
    const y = (k + rng.range(0.2, 0.8)) * (TILE / n);
    const x = k % 2 ? W - rng.range(-20, 50) : rng.range(-20, 50);
    const s = size * rng.range(0.8, 1.2);
    c.beginPath();
    for (const [dx, dy, r] of [[-1.5, 0.12, 0.42], [-0.8, -0.18, 0.62], [0.05, -0.4, 0.8], [0.9, -0.12, 0.6], [1.6, 0.14, 0.4]]) {
      c.moveTo(x + dx * s + r * s, y + dy * s);
      c.arc(x + dx * s, y + dy * s, r * s, 0, 7);
    }
    c.rect(x - 1.5 * s, y, 3.1 * s, 0.54 * s);
    c.fill();
  }
}

export function buildScene(world: number, scale: number): Scene {
  const steps: Step[] = [];
  const p = PALETTES[world];
  const s = Math.min(scale, 2);
  const stars = strip(steps, s, (c) => {
    const rng = new Rng(900 + world);
    c.fillStyle = p.star;
    for (let k = 0; k < (world === 4 ? 26 : 70); k++) {
      c.globalAlpha = rng.range(0.15, 0.7);
      c.beginPath();
      c.arc(rng.range(0, W), rng.range(0, TILE), rng.range(0.5, 1.5), 0, 7);
      c.fill();
    }
    c.globalAlpha = 1;
  });
  const far = strip(steps, s, (c) => {
    if (world === 0) garden(c, 11, p.far, 130, 34);
    else if (world === 1) bazaar(c, 21, p.far, false, p.lamps);
    else if (world === 2) harbor(c, 31, p.far, false);
    else if (world === 3) mountain(c, 41, p.far, false);
    else clouds(c, 51, p.far, 6, 62);
  });
  const mid = strip(steps, s, (c) => {
    if (world === 0) garden(c, 12, p.mid, 92, 46);
    else if (world === 1) bazaar(c, 22, p.mid, true, p.lamps);
    else if (world === 2) harbor(c, 32, p.mid, true);
    else if (world === 3) mountain(c, 42, p.mid, true);
    else clouds(c, 52, p.mid, 5, 46);
  });
  return { steps, layers: [{ img: stars, depth: 0.06 }, { img: far, depth: 0.18 }, { img: mid, depth: 0.42 }] };
}
