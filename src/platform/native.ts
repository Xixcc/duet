import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Preferences } from '@capacitor/preferences';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar } from '@capacitor/status-bar';

export const isNative = Capacitor.isNativePlatform();

export const storage = {
  async get(key: string): Promise<string | null> {
    try {
      // Web views may purge localStorage; native preferences survive.
      if (isNative) return (await Preferences.get({ key })).value;
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string): void {
    try {
      if (isNative) void Preferences.set({ key, value }).catch(() => {});
      else localStorage.setItem(key, value);
    } catch {
      /* Private mode: the game still works, it just forgets. */
    }
  },
};

export type Buzz = 'light' | 'medium' | 'heavy' | 'success' | 'error';
let hapticsOn = true;

export function setHaptics(on: boolean): void {
  hapticsOn = on;
}

export function buzz(kind: Buzz): void {
  if (!hapticsOn) return;
  if (!isNative) {
    const ms = { light: 8, medium: 16, heavy: 35, success: 24, error: 45 }[kind];
    try {
      navigator.vibrate?.(ms);
    } catch {
      /* unsupported */
    }
    return;
  }
  const done =
    kind === 'success' ? Haptics.notification({ type: NotificationType.Success })
    : kind === 'error' ? Haptics.notification({ type: NotificationType.Error })
    : Haptics.impact({ style: kind === 'light' ? ImpactStyle.Light : kind === 'medium' ? ImpactStyle.Medium : ImpactStyle.Heavy });
  done.catch(() => {});
}

export function onLifecycle(cb: { pause(): void; resume(): void; back(): void }): void {
  document.addEventListener('visibilitychange', () => (document.hidden ? cb.pause() : cb.resume()));
  window.addEventListener('blur', () => cb.pause());
  window.addEventListener('pagehide', () => cb.pause());
  if (!isNative) return;
  void App.addListener('pause', () => cb.pause());
  void App.addListener('resume', () => cb.resume());
  void App.addListener('backButton', () => cb.back());
}

export function minimizeApp(): void {
  if (isNative && Capacitor.getPlatform() === 'android') void App.minimizeApp().catch(() => {});
}

export function ready(): void {
  if (!isNative) return;
  void StatusBar.hide().catch(() => {});
  void SplashScreen.hide().catch(() => {});
}

export async function appVersion(): Promise<string> {
  if (!isNative) return '1.0.0';
  return App.getInfo().then((i) => i.version, () => '1.0.0');
}
