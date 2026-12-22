import { Capacitor } from '@capacitor/core';
import { NativePurchases, PURCHASE_TYPE, type Transaction } from '@capgo/native-purchases';
import { PRODUCTS, type ProductId } from './config';
import { fake } from './fake';

/** Purchases go through Google Play and the App Store only; the game never sees a card number. */
export type BuyResult = 'bought' | 'pending' | 'cancelled' | 'failed';

export const shopSupported = Capacitor.isNativePlatform() || fake.on;

const prices = new Map<string, string>();
export const priceOf = (id: ProductId): string | undefined => prices.get(id);

const isOurs = (id: string): id is ProductId => (PRODUCTS as readonly string[]).includes(id);
/** Play reports "1" once the money has arrived ("0" is a pending cash payment). The App Store reports no state. */
const paid = (p: Transaction): boolean => !p.revocationDate && (p.purchaseState === undefined || p.purchaseState === '1');

export async function loadPrices(): Promise<void> {
  if (fake.on) {
    prices.set(PRODUCTS[0], '₺79,99').set(PRODUCTS[1], '₺49,99');
    return;
  }
  if (!shopSupported) return;
  try {
    const { products } = await NativePurchases.getProducts({ productIdentifiers: [...PRODUCTS], productType: PURCHASE_TYPE.INAPP });
    for (const p of products) prices.set(p.identifier, p.priceString);
  } catch {
    /* Offline, or not in the store yet: the shop says so. */
  }
}

/** What the store account owns, or null when the store could not be asked. */
export async function ownedProducts(): Promise<ProductId[] | null> {
  if (fake.on) return fake.owned.filter(isOurs);
  if (!shopSupported) return null;
  try {
    const { purchases } = await NativePurchases.getPurchases({ productType: PURCHASE_TYPE.INAPP, onlyCurrentEntitlements: true });
    return [...new Set(purchases.filter(paid).map((p) => p.productIdentifier).filter(isOurs))];
  } catch {
    return null;
  }
}

export async function restore(): Promise<ProductId[] | null> {
  if (!fake.on && shopSupported) {
    try {
      await NativePurchases.restorePurchases();
    } catch {
      return null;
    }
  }
  return ownedProducts();
}

export async function purchase(id: ProductId): Promise<BuyResult> {
  if (fake.on) {
    if (fake.buy === 'bought') fake.owned.push(id);
    return fake.buy;
  }
  try {
    const t = await NativePurchases.purchaseProduct({ productIdentifier: id, productType: PURCHASE_TYPE.INAPP });
    return paid(t) ? 'bought' : 'pending';
  } catch (e) {
    const { code = '', message = '' } = e as { code?: string; message?: string };
    if (code === 'PURCHASE_PENDING' || /pending/i.test(message)) return 'pending';
    if (code === 'USER_CANCELED' || /cancell?ed/i.test(message)) return 'cancelled';
    // Bought before on this account: the caller reads the list again and finds it.
    if (code === 'ITEM_ALREADY_OWNED' || /already owned/i.test(message)) return 'bought';
    return 'failed';
  }
}

/** A purchase can finish later: cash paid at a shop, or a parent approving on their own phone. */
export function onPurchasesChanged(cb: () => void): void {
  if (Capacitor.isNativePlatform()) void NativePurchases.addListener('transactionUpdated', cb).catch(() => {});
}
