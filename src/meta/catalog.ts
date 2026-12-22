export type WingShape = 'round' | 'long' | 'sharp' | 'luna';
export type WingMark = 'eye' | 'band' | 'dots' | 'plain' | 'vein';

export interface Skin {
  id: string;
  price: number;
  /** Unlocked with stars instead of pollen. */
  stars?: number;
  shape: WingShape;
  mark: WingMark;
  wing: string;
  edge: string;
  spot: string;
  body: string;
}

export const SKINS: Skin[] = [
  { id: 'cream', price: 0, shape: 'round', mark: 'eye', wing: '#f6e7c8', edge: '#c99a62', spot: '#8a4b2f', body: '#6b4630' },
  { id: 'rose', price: 150, shape: 'round', mark: 'band', wing: '#f7a8a0', edge: '#c94f62', spot: '#ffe3b8', body: '#7a2f42' },
  { id: 'mint', price: 250, shape: 'long', mark: 'dots', wing: '#b9ead0', edge: '#3f9b86', spot: '#1f5b57', body: '#24524c' },
  { id: 'tile', price: 400, shape: 'round', mark: 'vein', wing: '#e8f3f4', edge: '#2277a8', spot: '#d4483b', body: '#1c4a73' },
  { id: 'tiger', price: 550, shape: 'sharp', mark: 'band', wing: '#ffb14a', edge: '#3a2620', spot: '#3a2620', body: '#3a2620' },
  { id: 'luna', price: 750, shape: 'luna', mark: 'eye', wing: '#d6f0a6', edge: '#7fb069', spot: '#e07a8b', body: '#f2f0dc' },
  { id: 'ember', price: 1000, shape: 'sharp', mark: 'dots', wing: '#e4572e', edge: '#7c1d25', spot: '#ffd166', body: '#4a1520' },
  { id: 'paper', price: 0, stars: 45, shape: 'sharp', mark: 'plain', wing: '#ffffff', edge: '#9fb4c0', spot: '#e4572e', body: '#5c6f7b' },
  { id: 'atlas', price: 0, stars: 100, shape: 'luna', mark: 'vein', wing: '#d98f4e', edge: '#7b3325', spot: '#fbe6b0', body: '#6a2b1f' },
  { id: 'night', price: 1500, shape: 'long', mark: 'eye', wing: '#4d6f8f', edge: '#d9e6ee', spot: '#f5d06f', body: '#d9e6ee' },
];

export interface Trail {
  id: string;
  price: number;
  colors: string[];
  kind: 'dust' | 'ribbon' | 'petal' | 'spark' | 'snow';
}

export const TRAILS: Trail[] = [
  { id: 'dust', price: 0, colors: ['#ffe9b3', '#f7cf7a'], kind: 'dust' },
  { id: 'ribbon', price: 200, colors: ['#f7a8a0', '#ffe3b8'], kind: 'ribbon' },
  { id: 'petal', price: 350, colors: ['#ff9fb0', '#ffd0d6', '#fff1ee'], kind: 'petal' },
  { id: 'spark', price: 500, colors: ['#ffd166', '#ff8c42', '#e4572e'], kind: 'spark' },
  { id: 'snow', price: 650, colors: ['#ffffff', '#cfe8f0'], kind: 'snow' },
  { id: 'tulip', price: 900, colors: ['#e4572e', '#2277a8', '#ffffff'], kind: 'petal' },
];

export type UpgradeId = 'magnet' | 'focus' | 'lives';
export const UPGRADES: Record<UpgradeId, { prices: number[]; values: number[] }> = {
  magnet: { prices: [120, 300, 600], values: [0, 7, 14, 22] },
  focus: { prices: [120, 300, 600], values: [1.8, 2.3, 2.9, 3.6] },
  lives: { prices: [800], values: [0, 1] },
};
