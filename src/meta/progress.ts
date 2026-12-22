import type { RunStats } from '../core/sim';
import type { Mode } from '../core/types';
import { LEVELS_PER_WORLD } from '../core/worlds';
import { PLUS } from '../monetize/config';
import { NEST, SKINS, TRAILS, UPGRADES, type Tier, type UpgradeId } from './catalog';
import { has, totalStars, worldOpen, type Save } from './save';

export interface RunResult {
  mode: Mode;
  won: boolean;
  stats: RunStats;
  /** Pollen on the course (journey only). */
  coursePollen: number;
  level: number | null;
  stops: number | null;
  day: string | null;
  /** Highest lantern lit. */
  reached?: number;
  /** Score to beat in a duel. */
  rival?: number | null;
}

type Metric = 'hops' | 'pollen' | 'perfects' | 'skips' | 'stations' | 'flow' | 'wins' | 'commutes' | 'cleanWins' | 'endlessScore' | 'chicks' | 'glows';

export interface Mission {
  id: string;
  metric: Metric;
  goal: number;
  reward: number;
  /** Best single run instead of a running sum. */
  single?: boolean;
}

export const MISSIONS: Mission[] = [
  { id: 'hops60', metric: 'hops', goal: 60, reward: 40 },
  { id: 'hops200', metric: 'hops', goal: 200, reward: 90 },
  { id: 'pollen60', metric: 'pollen', goal: 60, reward: 40 },
  { id: 'pollen200', metric: 'pollen', goal: 200, reward: 90 },
  { id: 'perfect8', metric: 'perfects', goal: 8, reward: 50 },
  { id: 'perfect25', metric: 'perfects', goal: 25, reward: 110 },
  { id: 'skip3', metric: 'skips', goal: 3, reward: 50 },
  { id: 'skip10', metric: 'skips', goal: 10, reward: 110 },
  { id: 'station3', metric: 'stations', goal: 3, reward: 50 },
  { id: 'station8', metric: 'stations', goal: 8, reward: 100 },
  { id: 'flow8', metric: 'flow', goal: 8, reward: 50, single: true },
  { id: 'flow16', metric: 'flow', goal: 16, reward: 120, single: true },
  { id: 'win3', metric: 'wins', goal: 3, reward: 60 },
  { id: 'clean2', metric: 'cleanWins', goal: 2, reward: 80 },
  { id: 'chick4', metric: 'chicks', goal: 4, reward: 50 },
  { id: 'chick12', metric: 'chicks', goal: 12, reward: 120 },
  { id: 'glow2', metric: 'glows', goal: 2, reward: 70 },
  { id: 'commute1', metric: 'commutes', goal: 1, reward: 40 },
  { id: 'commute3', metric: 'commutes', goal: 3, reward: 90 },
  { id: 'endless500', metric: 'endlessScore', goal: 500, reward: 60, single: true },
  { id: 'endless1500', metric: 'endlessScore', goal: 1500, reward: 140, single: true },
];

export const missionById = (id: string): Mission | undefined => MISSIONS.find((m) => m.id === id);

/** Keeps three missions active; the order follows how many were claimed, so none repeats early. */
export function fillMissions(s: Save): void {
  s.missions = s.missions.filter((m) => missionById(m.id));
  for (let k = 0; s.missions.length < 3 && k < MISSIONS.length * 2; k++) {
    const m = MISSIONS[((s.missionsDone + s.missions.length) * 7 + k) % MISSIONS.length];
    const busy = s.missions.some((x) => x.id === m.id || missionById(x.id)!.metric === m.metric);
    if (!busy) s.missions.push({ id: m.id, progress: 0 });
  }
}

export function claimMission(s: Save, id: string): number {
  const at = s.missions.findIndex((m) => m.id === id);
  const def = missionById(id);
  if (at < 0 || !def || s.missions[at].progress < def.goal) return 0;
  s.missions.splice(at, 1);
  s.missionsDone++;
  s.pollen += def.reward;
  fillMissions(s);
  return def.reward;
}

export interface Achievement {
  id: string;
  reward: number;
  goal: number;
  value(s: Save): number;
}

const worldDone = (w: number) => (s: Save) => s.levels.slice(w * LEVELS_PER_WORLD, (w + 1) * LEVELS_PER_WORLD).filter((m) => m & 1).length;

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first', reward: 20, goal: 1, value: (s) => s.totals.runs },
  { id: 'garden', reward: 100, goal: 12, value: worldDone(0) },
  { id: 'bazaar', reward: 120, goal: 12, value: worldDone(1) },
  { id: 'harbor', reward: 140, goal: 12, value: worldDone(2) },
  { id: 'mountain', reward: 160, goal: 12, value: worldDone(3) },
  { id: 'dawn', reward: 200, goal: 12, value: worldDone(4) },
  { id: 'stars60', reward: 150, goal: 60, value: totalStars },
  { id: 'stars180', reward: 500, goal: 180, value: totalStars },
  { id: 'hops1000', reward: 150, goal: 1000, value: (s) => s.totals.hops },
  { id: 'perfect100', reward: 150, goal: 100, value: (s) => s.totals.perfects },
  { id: 'flow20', reward: 150, goal: 20, value: (s) => s.totals.bestFlow },
  { id: 'skip50', reward: 150, goal: 50, value: (s) => s.totals.skips },
  { id: 'commuter', reward: 100, goal: 10, value: (s) => s.totals.commutes },
  { id: 'line', reward: 200, goal: 100, value: (s) => s.totals.stations },
  { id: 'streak7', reward: 200, goal: 7, value: (s) => s.daily.streak },
  { id: 'endless3000', reward: 200, goal: 3000, value: (s) => s.best.endless },
  { id: 'nest30', reward: 150, goal: 30, value: (s) => s.nest },
  { id: 'glow25', reward: 150, goal: 25, value: (s) => s.totals.glows },
  { id: 'owls', reward: 200, goal: 5, value: (s) => [11, 23, 35, 47, 59].filter((i) => s.levels[i] & 1).length },
  { id: 'duel', reward: 100, goal: 1, value: (s) => s.totals.duels },
  { id: 'closet', reward: 150, goal: 5, value: (s) => s.skins.length },
];

/** Moves chicks into the nest and hands over whatever that opens. */
export function settleChicks(s: Save, count: number): Tier[] {
  s.nest += count;
  const won: Tier[] = [];
  while (s.nestTier < NEST.length && s.nest >= NEST[s.nestTier].at) {
    const gift = NEST[s.nestTier++];
    s.pollen += gift.pollen ?? 0;
    if (gift.skin && !s.skins.includes(gift.skin)) s.skins.push(gift.skin);
    if (gift.trail && !s.trails.includes(gift.trail)) s.trails.push(gift.trail);
    won.push(gift);
  }
  return won;
}

export function collectAchievements(s: Save): Achievement[] {
  const won = ACHIEVEMENTS.filter((a) => !s.achievements.includes(a.id) && a.value(s) >= a.goal);
  for (const a of won) {
    s.achievements.push(a.id);
    s.pollen += a.reward;
  }
  return won;
}

/** Share of a level's pollen needed for the second star. */
export const POLLEN_GOAL = 0.5;
export const pollenGoal = (total: number): number => Math.max(1, Math.ceil(total * POLLEN_GOAL));

export interface Outcome {
  mask: number;
  newStars: number;
  record: boolean;
  bonus: number;
  /** The flight's pollen a second time, from Pervane Artı. */
  doubled: number;
  achievements: Achievement[];
  gifts: Tier[];
  missionsReady: number;
  worldOpened: number | null;
}

function dayBefore(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const p = new Date(y, m - 1, d - 1);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${p.getFullYear()}-${pad(p.getMonth() + 1)}-${pad(p.getDate())}`;
}

export function applyRun(s: Save, r: RunResult): Outcome {
  const { stats } = r;
  const out: Outcome = { mask: 0, newStars: 0, record: false, bonus: 0, doubled: 0, achievements: [], gifts: [], missionsReady: 0, worldOpened: null };
  const openBefore = [0, 1, 2, 3, 4].filter((w) => worldOpen(s, w)).length;
  s.run = null;
  s.pending = null;
  if (s.owned.includes(PLUS)) out.doubled = stats.pollen;
  s.pollen += stats.pollen + out.doubled;

  const t = s.totals;
  t.runs++;
  t.hops += stats.hops;
  t.pollen += stats.pollen;
  t.perfects += stats.perfects;
  t.skips += stats.skips;
  t.stations += stats.stations;
  t.time += stats.time;
  t.glows += stats.glows ?? 0;
  out.gifts = settleChicks(s, stats.chicks ?? 0);
  t.bestFlow = Math.max(t.bestFlow, stats.bestFlow);

  if (r.mode === 'journey' && r.level !== null && r.won) {
    out.mask = 1 | (stats.pollen >= pollenGoal(r.coursePollen) ? 2 : 0) | (stats.losses === 0 ? 4 : 0);
    const gained = out.mask & ~s.levels[r.level];
    out.newStars = (gained & 1) + ((gained >> 1) & 1) + ((gained >> 2) & 1);
    out.bonus = out.newStars * 10;
    s.levels[r.level] |= out.mask;
  } else if (r.mode === 'commute' && r.won) {
    t.commutes++;
    out.bonus = (r.stops ?? 1) * 8;
    const key = String(r.stops);
    const old = s.best.commute[key] ?? 0;
    out.record = stats.score > old;
    s.best.commute = { ...s.best.commute, [key]: Math.max(old, stats.score) };
  } else if (r.mode === 'endless') {
    out.record = stats.score > s.best.endless;
    s.best.endless = Math.max(s.best.endless, stats.score);
    s.best.endlessAt = Math.max(s.best.endlessAt, r.reached ?? 0);
  } else if (r.mode === 'duel') {
    if (r.rival != null && stats.score > r.rival) t.duels++;
  } else if (r.mode === 'daily' && r.day) {
    if (s.daily.day !== r.day) {
      s.daily = { day: r.day, score: 0, streak: s.daily.day === dayBefore(r.day) ? s.daily.streak + 1 : 1, rewarded: false };
      t.dailies++;
    }
    if (!s.daily.rewarded) {
      s.daily.rewarded = true;
      out.bonus = 30 + Math.min(7, s.daily.streak) * 10;
    }
    out.record = stats.score > s.daily.score;
    s.daily.score = Math.max(s.daily.score, stats.score);
    s.best.daily = Math.max(s.best.daily, stats.score);
  }
  s.pollen += out.bonus;

  const gain: Record<Metric, number> = {
    hops: stats.hops, pollen: stats.pollen, perfects: stats.perfects, skips: stats.skips, stations: stats.stations,
    flow: stats.bestFlow, wins: r.mode === 'journey' && r.won ? 1 : 0,
    cleanWins: r.mode === 'journey' && r.won && stats.losses === 0 ? 1 : 0,
    commutes: r.mode === 'commute' && r.won ? 1 : 0, endlessScore: r.mode === 'endless' ? stats.score : 0,
    chicks: stats.chicks ?? 0, glows: stats.glows ?? 0,
  };
  for (const m of s.missions) {
    const def = missionById(m.id);
    if (!def) continue;
    const v = gain[def.metric];
    m.progress = Math.min(def.goal, def.single ? Math.max(m.progress, v) : m.progress + v);
    if (m.progress >= def.goal) out.missionsReady++;
  }
  out.achievements = collectAchievements(s);
  const openAfter = [0, 1, 2, 3, 4].filter((w) => worldOpen(s, w)).length;
  if (openAfter > openBefore) out.worldOpened = openAfter - 1;
  return out;
}

export type Shelf = 'skins' | 'trails';

export function buy(s: Save, shelf: Shelf, id: string): boolean {
  const def = shelf === 'skins' ? SKINS.find((x) => x.id === id) : TRAILS.find((x) => x.id === id);
  if (!def) return false;
  const pick = () => {
    if (shelf === 'skins') s.skin = id;
    else s.trail = id;
  };
  if (has(s, shelf, id)) {
    pick();
    return true;
  }
  if (def.pack || def.nest) return false;
  const stars = 'stars' in def ? def.stars : undefined;
  if (stars !== undefined ? totalStars(s) < stars : s.pollen < def.price) return false;
  if (stars === undefined) s.pollen -= def.price;
  s[shelf].push(id);
  pick();
  return true;
}

export function buyUpgrade(s: Save, id: UpgradeId): boolean {
  const price = UPGRADES[id].prices[s.upgrades[id]];
  if (price === undefined || s.pollen < price) return false;
  s.pollen -= price;
  s.upgrades[id]++;
  return true;
}
