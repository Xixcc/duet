// Stops a store release that still has test ads or lacks the seller details Turkish law wants shown.
import { readFile } from 'node:fs/promises';

const TEST = '3940256099942544';
const read = (p) => readFile(new URL(`../${p}`, import.meta.url), 'utf8');
const problems = [];
const config = await read('src/monetize/config.ts');
for (const [file, text] of [
  ['src/monetize/config.ts (AD_UNITS)', config],
  ['android/app/src/main/res/values/strings.xml (admob_app_id)', await read('android/app/src/main/res/values/strings.xml')],
  ['ios/App/App/Info.plist (GADApplicationIdentifier)', await read('ios/App/App/Info.plist')],
]) if (text.includes(TEST)) problems.push(`${file}: hâlâ Google'ın deneme reklam kimliği var, gelir getirmez`);
const real = config.match(/const REAL = \{(.*)\}/)?.[1] ?? '';
for (const key of ['name', 'taxId', 'address', 'email']) {
  if (!new RegExp(`\\b${key}: '[^']+'`).test(real)) problems.push(`src/monetize/config.ts (REAL.${key}): satıcı bilgisi boş, satış kapalı kalır`);
}
if (problems.length) {
  console.error(`Yayına hazır değil:\n- ${problems.join('\n- ')}\nAyrıntı: docs/GELIR.md`);
  process.exit(1);
}
console.log('Gelir ayarları yayına hazır.');
