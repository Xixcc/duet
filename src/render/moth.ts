import type { Skin } from '../meta/catalog';

type Ctx = CanvasRenderingContext2D;

function upperWing(c: Ctx, shape: Skin['shape']): void {
  c.beginPath();
  c.moveTo(1, -2);
  if (shape === 'round') {
    c.bezierCurveTo(6, -13, 19, -14, 19, -5);
    c.bezierCurveTo(19, 1, 9, 4, 1, 2);
  } else if (shape === 'long') {
    c.bezierCurveTo(5, -11, 20, -15, 23, -9);
    c.bezierCurveTo(23, -3, 10, 3, 1, 2);
  } else if (shape === 'sharp') {
    c.bezierCurveTo(5, -9, 14, -14, 22, -14);
    c.bezierCurveTo(20, -6, 13, 3, 1, 2);
  } else {
    c.bezierCurveTo(6, -14, 18, -15, 20, -8);
    c.bezierCurveTo(17, -5, 14, 2, 1, 2);
  }
  c.closePath();
}

function lowerWing(c: Ctx, shape: Skin['shape']): void {
  c.beginPath();
  c.moveTo(1, 0);
  if (shape === 'luna') {
    c.bezierCurveTo(10, 0, 14, 6, 9, 11);
    c.bezierCurveTo(7, 15, 10, 19, 8, 23);
    c.bezierCurveTo(4, 20, 5, 13, 1, 7);
  } else if (shape === 'sharp') {
    c.bezierCurveTo(9, 0, 15, 5, 13, 13);
    c.bezierCurveTo(8, 12, 3, 9, 1, 6);
  } else {
    c.bezierCurveTo(9, 0, 15, 4, 12, 10);
    c.bezierCurveTo(9, 14, 3, 11, 1, 6);
  }
  c.closePath();
}

/** Draws a moth seen from above, heading up the -y axis. flap: 0 (open) .. 1 (nearly closed). */
export function drawMoth(c: Ctx, skin: Skin, x: number, y: number, heading: number, flap: number, scale: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(heading);
  c.scale(scale, scale);
  c.lineJoin = 'round';
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side * (1 - flap * 0.62), 1);
    c.lineWidth = 1.5;
    c.strokeStyle = skin.edge;
    lowerWing(c, skin.shape);
    c.fillStyle = skin.wing;
    c.fill();
    c.globalAlpha = 0.28;
    c.fillStyle = skin.edge;
    c.fill();
    c.globalAlpha = 1;
    c.stroke();
    upperWing(c, skin.shape);
    c.fillStyle = skin.wing;
    c.fill();
    c.save();
    c.clip();
    c.fillStyle = skin.spot;
    c.strokeStyle = skin.spot;
    if (skin.mark === 'eye') {
      c.beginPath();
      c.arc(12, -6, 3.4, 0, 7);
      c.fill();
      c.fillStyle = skin.wing;
      c.beginPath();
      c.arc(12.6, -6.6, 1.3, 0, 7);
      c.fill();
    } else if (skin.mark === 'band') {
      c.lineWidth = 2.6;
      c.beginPath();
      c.moveTo(8, -14);
      c.quadraticCurveTo(12, -5, 7, 4);
      c.moveTo(14.5, -15);
      c.quadraticCurveTo(18, -6, 13, 3);
      c.stroke();
    } else if (skin.mark === 'dots') {
      for (const [dx, dy, r] of [[8, -4, 1.7], [13, -8, 2], [15, -3, 1.5], [18, -9, 1.4]]) {
        c.beginPath();
        c.arc(dx, dy, r, 0, 7);
        c.fill();
      }
    } else if (skin.mark === 'vein') {
      c.lineWidth = 1.1;
      c.beginPath();
      for (const [vx, vy] of [[12, -14], [20, -10], [20, -3]]) {
        c.moveTo(1, 0);
        c.quadraticCurveTo(vx * 0.5, vy * 0.7, vx, vy);
      }
      c.stroke();
      c.beginPath();
      c.arc(12, -6, 2, 0, 7);
      c.fill();
    }
    c.restore();
    upperWing(c, skin.shape);
    c.stroke();
    c.restore();
  }
  c.fillStyle = skin.body;
  c.beginPath();
  c.ellipse(0, 2, 2.6, 8, 0, 0, 7);
  c.fill();
  c.beginPath();
  c.arc(0, -6, 2.9, 0, 7);
  c.fill();
  c.strokeStyle = skin.body;
  c.lineWidth = 1.2;
  c.lineCap = 'round';
  c.beginPath();
  c.moveTo(-1, -8);
  c.quadraticCurveTo(-3, -13, -7, -14);
  c.moveTo(1, -8);
  c.quadraticCurveTo(3, -13, 7, -14);
  c.stroke();
  c.restore();
}
