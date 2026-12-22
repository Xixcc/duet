import { readDuel, duelCode, type Duel } from '../core/ghost';
import type { Snapshot } from '../core/sim';
import { LEVELS_PER_WORLD, LEVEL_COUNT, UNLOCK_AFTER } from '../core/worlds';
import { PRODUCTS } from '../monetize/config';
import { SKINS, TRAILS, UPGRADES, type UpgradeId } from './catalog';
import type { RunResult } from './progress';

export type Lang = 'tr' | 'en';

export interface MissionState {
  id: string;
  progress: number;
}

export interface Save {
  v: 1;
  settings: {
    lang: Lang | null;
    sound: boolean;
    music: boolean;
    haptics: boolean;
    hand: 'left' | 'right';
    pace: 'calm' | 'normal' | 'brisk';
    aim: boolean;
    contrast: boolean;
    motion: boolean;
    /** Your fastest flight flies along in levels. */
    ghost: boolean;
  };
  pollen: number;
  /** Bitmask per level: 1 finished, 2 pollen goal, 4 no light lost. */
  levels: number[];
  /** Chicks living in the nest. */
  nest: number;
  /** Nest gifts already given. */
  nestTier: number;
  /** The friend's flight being answered. */
  duel: Duel | null;
  best: { endless: number; /** Lantern where the best endless flight ended. */ endlessAt: number; daily: number; commute: Record<string, number> };
  daily: { day: string; score: number; streak: number; rewarded: boolean };
  skins: string[];
  skin: string;
  trails: string[];
  trail: string;
  upgrades: Record<UpgradeId, number>;
  missions: MissionState[];
  missionsDone: number;
  achievements: string[];
  totals: {
    runs: number; hops: number; pollen: number; perfects: number; skips: number;
    stations: number; bestFlow: number; time: number; commutes: number; dailies: number;
    glows: number; duels: number;
  };
  tutorialDone: boolean;
  /** One-time tips already shown. */
  hints: string[];
  /** Store purchases last confirmed by the store, so they also work offline. */
  owned: string[];
  /** The player agreed to rewarded ads. Can be taken back in Settings. */
  adsConsent: boolean;
  /** A lost flight still waiting for a second chance; booked on the next start if the app dies here. */
  pending: RunResult | null;
  run: { snapshot: Snapshot; level: number | null; stops: number | null; day: string | null } | null;
}

export function freshSave(): Save {
  return {
    v: 1,
    settings: {
      lang: null, sound: true, music: true, haptics: true, hand: 'right', pace: 'normal',
      aim: true, contrast: false, motion: true, ghost: true,
    },
    pollen: 0,
    levels: Array<number>(LEVEL_COUNT).fill(0),
    nest: 0, nestTier: 0, duel: null,
    best: { endless: 0, endlessAt: 0, daily: 0, commute: {} },
    daily: { day: '', score: 0, streak: 0, rewarded: false },
    skins: ['cream'], skin: 'cream', trails: ['dust'], trail: 'dust',
    upgrades: { magnet: 0, focus: 0, lives: 0 },
    missions: [], missionsDone: 0, achievements: [],
    totals: { runs: 0, hops: 0, pollen: 0, perfects: 0, skips: 0, stations: 0, bestFlow: 0, time: 0, commutes: 0, dailies: 0, glows: 0, duels: 0 },
    tutorialDone: false,
    hints: [],
    owned: [],
    adsConsent: false,
    pending: null,
    run: null,
  };
}

/** Accepts anything: old, partial or damaged saves are repaired field by field. */
export function parseSave(text: string | null): Save {
  const base = freshSave();
  if (!text) return base;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return base;
  }
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return base;
  const out = merge(base, raw) as Save;
  const list = (raw as Partial<Save>).levels;
  out.levels = base.levels.map((_, i) => (Array.isArray(list) && Number.isInteger(list[i]) ? list[i] & 7 : 0));
  out.skins = [...new Set(['cream', ...out.skins])].filter((id) => SKINS.some((s) => s.id === id));
  out.trails = [...new Set(['dust', ...out.trails])].filter((id) => TRAILS.some((s) => s.id === id));
  setOwned(out, out.owned);
  for (const id of Object.keys(UPGRADES) as UpgradeId[]) {
    out.upgrades[id] = Math.max(0, Math.min(UPGRADES[id].prices.length, Math.floor(out.upgrades[id])));
  }
  if (out.settings.lang !== 'tr' && out.settings.lang !== 'en') out.settings.lang = null;
  out.missions = out.missions.filter((m) => typeof m?.id === 'string' && Number.isFinite(m.progress));
  try {
    out.duel = out.duel && readDuel(duelCode(out.duel));
  } catch {
    out.duel = null;
  }
  const run = (raw as Partial<Save>).run;
  const wait = (raw as Partial<Save>).pending;
  out.pending = wait?.stats && Number.isFinite(wait.stats.pollen) && Number.isFinite(wait.stats.score) ? wait : null;
  out.run = run?.snapshot?.v === 1 && run.snapshot.spec && run.snapshot.stats ? run : null;
  return out;
}

export function has(s: Save, shelf: 'skins' | 'trails', id: string): boolean {
  const pack = (shelf === 'skins' ? SKINS : TRAILS).find((k) => k.id === id)?.pack;
  return pack ? s.owned.includes(pack) : s[shelf].includes(id);
}

/** Takes over the store's list; a refunded pack comes off the moth. */
export function setOwned(s: Save, owned: string[]): void {
  s.owned = PRODUCTS.filter((id) => owned.includes(id));
  if (!has(s, 'skins', s.skin)) s.skin = 'cream';
  if (!has(s, 'trails', s.trail)) s.trail = 'dust';
}

function merge(base: unknown, raw: unknown): unknown {
  if (raw === undefined || raw === null) return base;
  if (Array.isArray(base)) return Array.isArray(raw) ? raw : base;
  if (base !== null && typeof base === 'object') {
    if (typeof raw !== 'object' || Array.isArray(raw)) return base;
    const keys = Object.keys(base);
    if (!keys.length) return raw;
    const out: Record<string, unknown> = {};
    for (const k of keys) out[k] = merge((base as Record<string, unknown>)[k], (raw as Record<string, unknown>)[k]);
    return out;
  }
  if (base === null) return raw;
  if (typeof base === 'number') return typeof raw === 'number' && Number.isFinite(raw) ? raw : base;
  return typeof raw === typeof base ? raw : base;
}

export const starCount = (mask: number): number => (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1);
export const totalStars = (s: Save): number => s.levels.reduce((n, m) => n + starCount(m), 0);

export function worldOpen(s: Save, world: number): boolean {
  if (world === 0) return true;
  const start = (world - 1) * LEVELS_PER_WORLD;
  return s.levels.slice(start, start + LEVELS_PER_WORLD).filter((m) => m & 1).length >= UNLOCK_AFTER;
}

export function levelOpen(s: Save, level: number): boolean {
  if (!worldOpen(s, Math.floor(level / LEVELS_PER_WORLD))) return false;
  return level % LEVELS_PER_WORLD === 0 || (s.levels[level - 1] & 1) === 1;
}

/** First open level that is not finished yet. */
export function nextLevel(s: Save): number {
  for (let i = 0; i < LEVEL_COUNT; i++) if (!(s.levels[i] & 1) && levelOpen(s, i)) return i;
  return LEVEL_COUNT - 1;
}
