import { fake } from './fake';

/**
 * Everything to fill in before a store release. `npm run release:check` refuses a release until it is done.
 * The ad ids below are Google's public test ids: they show test ads and earn nothing.
 */
export const AD_UNITS = {
  android: 'ca-app-pub-3940256099942544/5224354917',
  ios: 'ca-app-pub-3940256099942544/1712485313',
};

/**
 * Shown before every purchase (Mesafeli Sözleşmeler Yönetmeliği, articles 5 and 6). Nothing can be bought while
 * a field is empty. It is public, both in the app and in this repository: see docs/GELIR.md before filling it in.
 */
const REAL = { name: '', taxId: '', address: '', email: '' };
const DEMO = { name: 'DENEME SATICI', taxId: '0000000000', address: 'Deneme Mah. 1, İstanbul', email: 'deneme@example.com' };
export const SELLER = fake.on ? DEMO : REAL;

export const sellerReady = Object.values(SELLER).every((v) => v.trim() !== '');

/** One-time, non-consumable products. The same ids must exist in both stores. */
export const PRODUCTS = ['pervane_arti', 'pervane_sedef'] as const;
export type ProductId = (typeof PRODUCTS)[number];
export const PLUS: ProductId = 'pervane_arti';
export const PACK: ProductId = 'pervane_sedef';
