// Folds dist/ into one HTML file (dist-single/index.html) for sharing a playable preview.
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';

const dir = 'dist/assets';
const files = await readdir(dir);
const css = files.find((f) => f.endsWith('.css'));
const js = files.find((f) => /^index-.*\.js$/.test(f));
let style = await readFile(`${dir}/${css}`, 'utf8');
for (const f of files.filter((f) => f.endsWith('.woff2'))) {
  const data = (await readFile(`${dir}/${f}`)).toString('base64');
  style = style.replaceAll(new RegExp(`url\\((["']?)[^)]*${f}\\1\\)`, 'g'), () => `url(data:font/woff2;base64,${data})`);
}
const script = (await readFile(`${dir}/${js}`, 'utf8')).replaceAll('</script', '<\\/script');
let html = await readFile('dist/index.html', 'utf8');
html = html
  .replace(/<script type="module"[^>]*><\/script>/, '')
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${style}</style>`)
  .replace('</title>', '</title>\n    <meta name="claude:search" content="Pervane, a one-thumb portrait mobile game in Turkish and English. The player guides a moth that circles lanterns: hold to slow time, let go to fly to the next light. Rides of 1 to 10 stops, 60 levels, an endless mode and a daily flight, drawn as a colourful illustrated night. A casual arcade game for short trips.">')
  .replace('</body>', () => `<script type="module">${script}</script></body>`);
await mkdir('dist-single', { recursive: true });
await writeFile('dist-single/index.html', html);
console.log(`dist-single/index.html ${(html.length / 1024).toFixed(0)} KB`);
