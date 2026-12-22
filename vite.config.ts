import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: { // Android 7 phones may carry a system web view this old.
    target: ['chrome66', 'safari14'],
    cssTarget: ['chrome66', 'safari14'],
    modulePreload: { polyfill: false },
    assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
});
