// Paints the app icon and splash with the game's own drawing code and writes every native size.
// Usage: npm run assets
import { writeFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const vite = await createServer({ server: { port: 4311, host: '127.0.0.1' }, logLevel: 'error' });
await vite.listen();
const browser = await chromium.launch();
const page = await browser.newPage();
await page.route('**/blank', (r) => r.fulfill({ contentType: 'text/html', body: '<!DOCTYPE html>' }));
await page.goto('http://127.0.0.1:4311/blank');

/** kind: icon (square, opaque), round, fg (adaptive foreground), splash (w x h), mark (splash icon) */
async function paint(file, kind, w, h = w) {
  const data = await page.evaluate(async ([kind, w, h]) => {
    const { drawMoth } = await import('/src/render/moth.ts');
    const { drawLantern } = await import('/src/render/lanterns.ts');
    const { SKINS } = await import('/src/meta/catalog.ts');
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const c = cv.getContext('2d', { alpha: kind !== 'icon' && kind !== 'splash' });
    const s = Math.min(w, h);
    if (kind === 'round') {
      c.beginPath();
      c.arc(w / 2, h / 2, s / 2, 0, 7);
      c.clip();
    }
    if (kind !== 'fg' && kind !== 'mark') {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, kind === 'splash' ? '#0f2a2c' : '#17504a');
      g.addColorStop(1, kind === 'splash' ? '#0f2a2c' : '#0d2729');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    }
    // Adaptive icons may be cropped to the middle two thirds.
    const k = (kind === 'icon' || kind === 'round' ? 1 : kind === 'splash' ? 0.2 : 0.62) * s / 100;
    c.translate(w / 2, h / 2);
    c.scale(k, k);
    const glow = c.createRadialGradient(-7, 8, 0, -7, 8, 52);
    glow.addColorStop(0, 'rgba(255,190,90,0.95)');
    glow.addColorStop(0.45, 'rgba(255,170,70,0.35)');
    glow.addColorStop(1, 'rgba(255,170,70,0)');
    c.fillStyle = glow;
    c.fillRect(-60, -60, 120, 120);
    c.strokeStyle = '#ffd98f';
    c.lineWidth = 2.2;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(-7, 8, 35, -0.05, Math.PI * 1.5);
    c.stroke();
    c.save();
    c.translate(-7, 8);
    c.scale(1.45, 1.45);
    drawLantern(c, 0, '#ffb454', 1, 0);
    c.restore();
    drawMoth(c, SKINS[0], 19, -19, 0.75, 0, 1.22);
    return cv.toDataURL('image/png').split(',')[1];
  }, [kind, w, h]);
  await writeFile(file, Buffer.from(data, 'base64'));
}

await mkdir('assets', { recursive: true });
await paint('assets/icon-1024.png', 'icon', 1024);
await paint('assets/icon-512.png', 'icon', 512);

const ios = 'ios/App/App/Assets.xcassets';
await paint(`${ios}/AppIcon.appiconset/AppIcon-512@2x.png`, 'icon', 1024);
for (const n of ['', '-1', '-2']) await paint(`${ios}/Splash.imageset/splash-2732x2732${n}.png`, 'splash', 2732);

const res = 'android/app/src/main/res';
for (const [d, q] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
  await paint(`${res}/mipmap-${d}/ic_launcher.png`, 'icon', 48 * q);
  await paint(`${res}/mipmap-${d}/ic_launcher_round.png`, 'round', 48 * q);
  await paint(`${res}/mipmap-${d}/ic_launcher_foreground.png`, 'fg', 108 * q);
  await paint(`${res}/drawable-port-${d}/splash.png`, 'splash', 320 * q, 480 * q);
  await paint(`${res}/drawable-land-${d}/splash.png`, 'splash', 480 * q, 320 * q);
}
await paint(`${res}/drawable/splash.png`, 'splash', 480, 320);
await browser.close();
await vite.close();
process.exit(0);
