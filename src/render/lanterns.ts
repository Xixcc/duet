import type { Lantern } from '../core/types';
import { PALETTES } from './palette';

type Ctx = CanvasRenderingContext2D;

export function lampColor(l: Lantern): string {
  const p = PALETTES[l.world];
  return l.kind === 'station' ? p.lamp : p.lamps[l.i % p.lamps.length];
}

/** ctx.roundRect needs iOS 16 / Chrome 99; the app supports older ones. */
function roundRect(c: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function ellipse(c: Ctx, x: number, y: number, rx: number, ry: number): void {
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, 7);
}

/** Lantern body, centred on the origin, about 32 units tall. lit: 0..1 */
export function drawLantern(c: Ctx, world: number, color: string, lit: number, k: number): void {
  const p = PALETTES[world];
  const glass = 0.42 + lit * 0.58;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.strokeStyle = p.frame;
  c.fillStyle = p.frame;
  c.lineWidth = 1.6;
  if (world === 0) {
    c.beginPath();
    c.moveTo(0, -24);
    c.lineTo(0, -13);
    c.moveTo(0, 13);
    c.lineTo(0, 22);
    c.stroke();
    c.save();
    c.globalAlpha *= glass;
    c.fillStyle = color;
    ellipse(c, 0, 0, 16, 13);
    c.fill();
    c.restore();
    c.globalAlpha *= 0.55;
    ellipse(c, 0, 0, 9.5, 13);
    c.stroke();
    ellipse(c, 0, 0, 3, 13);
    c.stroke();
    c.globalAlpha /= 0.55;
    c.fillRect(-6, -15, 12, 3.5);
    c.fillRect(-5, 11.5, 10, 3);
  } else if (world === 1) {
    c.beginPath();
    c.moveTo(0, -26);
    c.lineTo(0, -16);
    c.stroke();
    c.save();
    c.globalAlpha *= glass;
    c.fillStyle = color;
    c.beginPath();
    c.arc(0, 0, 14.5, 0, 7);
    c.fill();
    c.clip();
    const other = p.lamps[(p.lamps.indexOf(color) + 1 + p.lamps.length) % p.lamps.length];
    for (let a = 0; a < 8; a++) {
      c.fillStyle = a % 2 ? other : '#fff4d6';
      c.save();
      c.rotate((a / 8) * Math.PI * 2 + k * 0.15);
      c.beginPath();
      c.moveTo(6, 0);
      c.lineTo(10, -3);
      c.lineTo(14, 0);
      c.lineTo(10, 3);
      c.fill();
      c.restore();
    }
    c.fillStyle = '#fff4d6';
    c.beginPath();
    c.arc(0, 0, 3.6, 0, 7);
    c.fill();
    c.restore();
    c.beginPath();
    c.moveTo(-7, -12.5);
    c.quadraticCurveTo(0, -23, 7, -12.5);
    c.fill();
    c.beginPath();
    c.moveTo(-4, 14);
    c.lineTo(0, 21);
    c.lineTo(4, 14);
    c.fill();
    c.beginPath();
    c.arc(0, 0, 14.5, 0, 7);
    c.stroke();
  } else if (world === 2) {
    c.beginPath();
    c.arc(0, -17, 5, Math.PI, 0);
    c.stroke();
    c.save();
    c.globalAlpha *= glass;
    c.fillStyle = color;
    c.beginPath();
    roundRect(c, -11, -11, 22, 23, 7);
    c.fill();
    c.restore();
    c.beginPath();
    roundRect(c, -11, -11, 22, 23, 7);
    c.moveTo(-11, 1);
    c.lineTo(11, 1);
    c.moveTo(-4, -11);
    c.lineTo(-4, 12);
    c.moveTo(4, -11);
    c.lineTo(4, 12);
    c.stroke();
    c.beginPath();
    roundRect(c, -9, -17, 18, 6, 3);
    roundRect(c, -13, 12, 26, 5, 2);
    c.fill();
  } else if (world === 3) {
    c.save();
    c.globalAlpha *= glass;
    c.fillStyle = color;
    c.fillRect(-10, -9, 20, 22);
    c.restore();
    c.strokeRect(-10, -9, 20, 22);
    c.beginPath();
    c.moveTo(0, -9);
    c.lineTo(0, 13);
    c.moveTo(-10, 2);
    c.lineTo(10, 2);
    c.stroke();
    c.beginPath();
    c.moveTo(-15, -8);
    c.lineTo(0, -21);
    c.lineTo(15, -8);
    c.fill();
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(-13, -11);
    c.lineTo(0, -22.5);
    c.lineTo(13, -11);
    c.quadraticCurveTo(7, -14, 4, -12);
    c.quadraticCurveTo(0, -16, -4, -12);
    c.quadraticCurveTo(-8, -14, -13, -11);
    c.fill();
    c.fillStyle = p.frame;
    c.fillRect(-13, 13, 26, 4);
  } else {
    c.save();
    c.globalAlpha *= glass;
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(-9, 14);
    c.bezierCurveTo(-18, 0, -16, -17, 0, -18);
    c.bezierCurveTo(16, -17, 18, 0, 9, 14);
    c.closePath();
    c.fill();
    c.restore();
    c.beginPath();
    c.moveTo(-9, 14);
    c.lineTo(9, 14);
    c.stroke();
    c.fillStyle = '#ff8c42';
    c.globalAlpha *= glass;
    c.beginPath();
    c.moveTo(-4, 14);
    c.quadraticCurveTo(-5, 7, 0, 2 + Math.sin(k * 9) * 1.4);
    c.quadraticCurveTo(5, 7, 4, 14);
    c.fill();
    c.globalAlpha /= glass;
  }
}
