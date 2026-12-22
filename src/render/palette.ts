export interface Palette {
  sky: [string, string, string];
  far: string;
  mid: string;
  near: string;
  lamp: string;
  lamps: string[];
  frame: string;
  star: string;
}

export const PALETTES: Palette[] = [
  // Garden: wet leaves after dusk
  { sky: ['#0d2729', '#17403d', '#2f6450'], far: '#1d4d45', mid: '#143a37', near: '#0b2526', lamp: '#ffb454', lamps: ['#ffb454', '#ff8f5a', '#ffd27a'], frame: '#6a2f24', star: '#e9f3d2' },
  // Bazaar: plum cloth and coloured glass
  { sky: ['#2a1230', '#5b1f42', '#9c3a48'], far: '#6d2a4b', mid: '#48183a', near: '#260d2a', lamp: '#ffd166', lamps: ['#f25f5c', '#3fb8af', '#ffd166', '#5b8def'], frame: '#c08a3e', star: '#ffd9a8' },
  // Harbor: cold water, warm windows
  { sky: ['#0c1b36', '#17406a', '#3f86a0'], far: '#1f5378', mid: '#143a5b', near: '#0a1c36', lamp: '#ffe08a', lamps: ['#ffe08a', '#ff7d5c', '#8fe3c8'], frame: '#c9d6dc', star: '#eaf6ff' },
  // Highland: snow light
  { sky: ['#222c4d', '#4b628c', '#9db4c9'], far: '#6d86a9', mid: '#46608a', near: '#26365c', lamp: '#ffc46b', lamps: ['#ffc46b', '#ff9e6b'], frame: '#5a3a2c', star: '#ffffff' },
  // Dawn: the sky turns
  { sky: ['#3a3f73', '#c4607a', '#ffb585'], far: '#e08a86', mid: '#a85077', near: '#4e3465', lamp: '#fff0b8', lamps: ['#fff0b8', '#ffd0a0', '#ffe3e3'], frame: '#8a3550', star: '#fff6e0' },
];
