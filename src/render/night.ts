import type { Skin } from '../meta/catalog';
import { drawMoth } from './moth';

type Ctx = CanvasRenderingContext2D;

function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const img = document.createElement('canvas');
  img.width = w;
  img.height = h;
  return [img, img.getContext('2d')!];
}

/** A round, downy little moth, drawn heading up. */
export function drawChick(c: Ctx, x: number, y: number, heading: number, flap: number, size = 1): void {
  c.save();
  c.translate(x, y);
  c.rotate(heading);
  c.scale(size, size);
  c.fillStyle = '#ffd98a';
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side * (1 - flap * 0.6), 1);
    c.beginPath();
    c.ellipse(7, -1, 6, 4.4, -0.45, 0, 7);
    c.ellipse(5.5, 4, 3.8, 3, 0.5, 0, 7);
    c.fill();
    c.restore();
  }
  c.fillStyle = '#fff3cf';
  c.beginPath();
  c.arc(0, 1.5, 5, 0, 7);
  c.arc(0, -4, 4, 0, 7);
  c.fill();
  c.fillStyle = '#3a2620';
  c.beginPath();
  c.arc(-1.9, -5.4, 1.1, 0, 7);
  c.arc(1.9, -5.4, 1.1, 0, 7);
  c.fill();
  c.strokeStyle = '#fff3cf';
  c.lineWidth = 1;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-1.4, -7.4);
  c.lineTo(-3.6, -11);
  c.moveTo(1.4, -7.4);
  c.lineTo(3.6, -11);
  c.stroke();
  c.restore();
}

/** Pre-drawn frames: drawing a whole moth through one alpha needs a picture of it. */
export class Sprites {
  private frames = new Map<string, HTMLCanvasElement>();

  private frame(key: string, paint: (c: Ctx) => void): HTMLCanvasElement {
    let f = this.frames.get(key);
    if (!f) {
      const [img, c] = canvas(120, 120);
      c.scale(2, 2);
      paint(c);
      f = img;
      this.frames.set(key, f);
    }
    return f;
  }

  private put(c: Ctx, img: HTMLCanvasElement, x: number, y: number, heading: number, alpha: number): void {
    c.save();
    c.globalAlpha = alpha;
    c.translate(x, y);
    c.rotate(heading);
    c.drawImage(img, -30, -30, 60, 60);
    c.restore();
  }

  moth(c: Ctx, skin: Skin, x: number, y: number, heading: number, open: boolean, alpha: number): void {
    this.put(c, this.frame(`${skin.id}${open}`, (f) => drawMoth(f, skin, 30, 30, 0, open ? 0 : 0.8, 1.04)), x, y, heading, alpha);
  }

  /** Dozens are on screen at once, so a flower is one small picture. */
  pollen(c: Ctx, x: number, y: number, turn: number, contrast: boolean): void {
    const img = this.frame(`pollen${turn}${contrast}`, (f) => {
      f.translate(30, 30);
      f.scale(3, 3);
      f.fillStyle = '#ffe48a';
      f.strokeStyle = contrast ? '#000000' : '#a8641e';
      f.lineWidth = 1.2;
      f.beginPath();
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + turn;
        f.moveTo(Math.cos(a) * 3 + 2.6, Math.sin(a) * 3);
        f.arc(Math.cos(a) * 3, Math.sin(a) * 3, 2.6, 0, 7);
      }
      f.stroke();
      f.fill();
      f.fillStyle = '#e07b39';
      f.beginPath();
      f.arc(0, 0, 2, 0, 7);
      f.fill();
    });
    c.drawImage(img, x - 10, y - 10, 20, 20);
  }

  chick(c: Ctx, x: number, y: number, heading: number, open: boolean, alpha = 1): void {
    this.put(c, this.frame(`chick${open}`, (f) => drawChick(f, 30, 30, 0, open ? 0 : 0.8, 1.1)), x, y, heading, alpha);
  }
}

let shade: HTMLCanvasElement | null = null;

/** Darkness with a soft hole of light, in one stretched picture. */
export function drawDark(c: Ctx, x: number, y: number, alpha: number): void {
  if (!shade) {
    const [img, s] = canvas(256, 256);
    const g = s.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(4,8,16,0)');
    g.addColorStop(0.17, 'rgba(4,8,16,0.05)');
    g.addColorStop(0.36, 'rgba(4,8,16,0.8)');
    g.addColorStop(0.5, 'rgba(4,8,16,0.95)');
    s.fillStyle = g;
    s.fillRect(0, 0, 256, 256);
    shade = img;
  }
  c.globalAlpha = alpha;
  c.drawImage(shade, x - 640, y - 640, 1280, 1280);
  c.globalAlpha = 1;
}

/** Rises from the bottom edge; near: 0 (far below) .. 1 (at your lantern). */
export function drawOwl(c: Ctx, x: number, y: number, time: number, near: number, light: boolean): void {
  const beat = Math.sin(time * (3 + near * 3)) * 10;
  c.save();
  c.translate(x, y);
  c.lineJoin = 'round';
  c.fillStyle = '#17121f';
  c.strokeStyle = '#ffb36b';
  c.lineWidth = 1.6;
  // Broad, rounded wings: long flight feathers under a shorter row
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    c.rotate((-10 - beat) * 0.012);
    for (let row = 0; row < 2; row++) {
      c.fillStyle = row ? '#3a2b38' : '#221a2b';
      for (let k = 6; k >= 0; k--) {
        c.save();
        c.translate(22 + k * (row ? 11 : 15), -8 - k * 2 + k * k * 0.5);
        c.rotate(-0.12 * k - 0.1);
        c.beginPath();
        c.ellipse(0, row ? 13 : 24, row ? 9 : 10.5, (row ? 20 : 33) - k * 1.2, 0, 0, 7);
        c.fill();
        c.stroke();
        c.restore();
      }
    }
    c.restore();
  }
  c.fillStyle = '#2a2030';
  // Head with ear tufts, then the pale face
  c.beginPath();
  c.moveTo(-30, -34);
  c.quadraticCurveTo(-18, -26, 0, -26);
  c.quadraticCurveTo(18, -26, 30, -34);
  c.bezierCurveTo(44, 0, 38, 50, 0, 62);
  c.bezierCurveTo(-38, 50, -44, 0, -30, -34);
  c.fill();
  c.stroke();
  // Barred chest
  c.beginPath();
  for (let row = 0; row < 3; row++) {
    for (let k = -1; k <= 1; k++) {
      const px = k * (13 - row * 3);
      c.moveTo(px - 4, 26 + row * 10);
      c.lineTo(px, 30 + row * 10);
      c.lineTo(px + 4, 26 + row * 10);
    }
  }
  c.stroke();
  c.fillStyle = '#6b5148';
  c.beginPath();
  c.arc(-13, 0, 16, 0, 7);
  c.arc(13, 0, 16, 0, 7);
  c.fill();
  // Eyes narrow when the light hurts them
  const open = light ? 0.25 : Math.sin(time * 0.9) > 0.97 ? 0.1 : 1;
  for (const side of [-1, 1]) {
    c.fillStyle = '#ffc23d';
    c.beginPath();
    c.ellipse(side * 13, 0, 10.5, 10.5 * open, 0, 0, 7);
    c.fill();
    c.fillStyle = '#120c14';
    c.beginPath();
    c.ellipse(side * 13, -2 * near, 5 + near * 1.5, (5 + near * 1.5) * open, 0, 0, 7);
    c.fill();
  }
  c.fillStyle = '#ffb36b';
  c.beginPath();
  c.moveTo(-4, 8);
  c.lineTo(4, 8);
  c.lineTo(0, 18);
  c.fill();
  c.restore();
}
