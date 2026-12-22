import { drawChick } from './night';

type Ctx = CanvasRenderingContext2D;
export const NEST_W = 340;
export const NEST_H = 250;
const LAMPS = ['#ffb454', '#ff7d5c', '#8fe3c8', '#ffe08a'];

interface Twig { x0: number; y0: number; x1: number; y1: number; w: number }

const twigs: Twig[] = [];
const tips: [number, number][] = [];

/** One old tree, always the same, so it becomes familiar. */
function grow(x: number, y: number, a: number, len: number, w: number, depth: number, turn: number): void {
  const x1 = x + Math.cos(a) * len;
  const y1 = y + Math.sin(a) * len;
  twigs.push({ x0: x, y0: y, x1, y1, w });
  if (depth === 0) {
    tips.push([x1, y1]);
    return;
  }
  grow(x1, y1, a - 0.5 - turn * 0.12, len * 0.76, w * 0.62, depth - 1, -turn);
  grow(x1, y1, a + 0.42 - turn * 0.1, len * 0.79, w * 0.66, depth - 1, turn);
  if (depth === 3) grow(x1, y1, a + turn * 0.05, len * 0.6, w * 0.5, depth - 2, turn);
}
grow(170, 250, -Math.PI / 2, 62, 17, 4, 1);
// Spread the first lamps over the whole crown.
tips.sort((a, b) => ((a[0] * 7.3 + a[1] * 3.1) % 11) - ((b[0] * 7.3 + b[1] * 3.1) % 11));

/** The nest tree: every little moth lights a lamp, and some of them fly around it. */
export function drawNest(c: Ctx, count: number, time: number): void {
  const g = c.createLinearGradient(0, 0, 0, NEST_H);
  g.addColorStop(0, '#0d2032');
  g.addColorStop(0.7, '#1c4a55');
  g.addColorStop(1, '#2f6450');
  c.fillStyle = g;
  c.fillRect(0, 0, NEST_W, NEST_H);
  c.fillStyle = '#e9f3d2';
  for (let k = 0; k < 26; k++) {
    c.globalAlpha = 0.35 + 0.35 * Math.sin(time * 1.3 + k * 2.1);
    c.fillRect((k * 83) % NEST_W, (k * 47) % 150, 1.6, 1.6);
  }
  c.globalAlpha = 1;
  const light = Math.min(1, count / 60);
  const halo = c.createRadialGradient(170, 105, 10, 170, 105, 170);
  halo.addColorStop(0, `rgba(255,190,100,${0.06 + light * 0.4})`);
  halo.addColorStop(1, 'rgba(255,190,100,0)');
  c.fillStyle = halo;
  c.fillRect(0, 0, NEST_W, NEST_H);
  c.fillStyle = '#0c2a26';
  c.beginPath();
  c.ellipse(170, 262, 230, 34, 0, 0, 7);
  c.fill();
  c.strokeStyle = '#2b1a1c';
  c.lineCap = 'round';
  for (const t of twigs) {
    c.lineWidth = t.w;
    c.beginPath();
    c.moveTo(t.x0, t.y0);
    c.lineTo(t.x1, t.y1);
    c.stroke();
  }
  tips.forEach(([x, y], k) => {
    // The crown fills lamp by lamp; dark ones show how much room is left.
    const on = k < count;
    const sway = Math.sin(time * 1.1 + k) * 1.4;
    c.strokeStyle = 'rgba(255,240,200,0.35)';
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + sway, y + 9);
    c.stroke();
    if (on) {
      c.globalAlpha = 0.24 + 0.08 * Math.sin(time * 3 + k * 1.7);
      c.fillStyle = LAMPS[k % 4];
      c.beginPath();
      c.arc(x + sway, y + 14, 12, 0, 7);
      c.fill();
      c.globalAlpha = 1;
    }
    c.fillStyle = on ? LAMPS[k % 4] : 'rgba(255,255,255,0.13)';
    c.beginPath();
    c.ellipse(x + sway, y + 14, 4.4, 5.2, 0, 0, 7);
    c.fill();
  });
  for (let k = 0; k < Math.min(count, 12); k++) {
    const a = time * (0.35 + (k % 4) * 0.09) * (k % 2 ? 1 : -1) + k * 1.9;
    const rx = 52 + ((k * 29) % 90);
    const x = 170 + Math.cos(a) * rx;
    const y = 104 + Math.sin(a * 1.3) * (28 + ((k * 17) % 44));
    const heading = Math.cos(a) * 0.5 + (Math.sin(a) > 0 === !!(k % 2) ? -1.2 : 1.2);
    drawChick(c, x, y, heading, 0.5 + 0.5 * Math.sin(time * 15 + k), 0.95);
  }
}
export const NEST_ROOM = tips.length;
