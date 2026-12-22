import { AdMob, MaxAdContentRating, RewardAdPluginEvents } from '@capacitor-community/admob';
import { Capacitor } from '@capacitor/core';
import { AD_UNITS } from './config';
import { fake } from './fake';

/**
 * Rewarded ads only, and only after the player has agreed and pressed the button. Nothing here contacts Google
 * before that. The game does not ask for an age, so every player gets the protections meant for children:
 * no personalised ads, no advertising id, content rated for everyone.
 */
export type AdResult = 'rewarded' | 'dismissed' | 'failed';

const WAIT_MS = 10_000;
/** Google drops a loaded ad after an hour. */
const FRESH_MS = 50 * 60_000;

let started: Promise<void> | null = null;
let loading: Promise<boolean> | null = null;
let loadedAt = 0;

export const adsSupported = Capacitor.isNativePlatform() || fake.on;
export const adsPossible = (): boolean => adsSupported && navigator.onLine !== false;

/** Loads an ad ahead of time. Call it only once the player has agreed to ads. */
export function prepareAd(): Promise<boolean> {
  if (fake.on || !adsSupported) return Promise.resolve(fake.on);
  if (loadedAt && Date.now() - loadedAt < FRESH_MS) return Promise.resolve(true);
  loading ??= (async () => {
    try {
      started ??= AdMob.initialize({ tagForChildDirectedTreatment: true, maxAdContentRating: MaxAdContentRating.General });
      await started.catch((e) => {
        started = null;
        throw e;
      });
      const adId = Capacitor.getPlatform() === 'ios' ? AD_UNITS.ios : AD_UNITS.android;
      await AdMob.prepareRewardVideoAd({ adId, npa: true });
      loadedAt = Date.now();
      return true;
    } catch {
      return false;
    } finally {
      loading = null;
    }
  })();
  return loading;
}

export async function showAd(): Promise<AdResult> {
  if (fake.on) {
    fake.adRequests++;
    await new Promise((r) => setTimeout(r, 250));
    return fake.ad;
  }
  const ready = await Promise.race([prepareAd(), new Promise<boolean>((r) => setTimeout(() => r(false), WAIT_MS))]);
  if (!ready) return 'failed';
  loadedAt = 0;
  // Closing an ad early never settles showRewardVideoAd() on Android, so the events decide.
  let rewarded = false;
  let finish!: (r: AdResult) => void;
  const done = new Promise<AdResult>((r) => (finish = r));
  const handles = await Promise.all([
    AdMob.addListener(RewardAdPluginEvents.Rewarded, () => (rewarded = true)),
    AdMob.addListener(RewardAdPluginEvents.Dismissed, () => setTimeout(() => finish(rewarded ? 'rewarded' : 'dismissed'), 150)),
    AdMob.addListener(RewardAdPluginEvents.FailedToShow, () => finish('failed')),
  ]);
  AdMob.showRewardVideoAd().then(() => (rewarded = true), () => finish('failed'));
  const result = await done;
  for (const h of handles) void h.remove();
  return result;
}
