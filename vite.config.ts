import { defineConfig } from 'vite';

// Relative base keeps the production build portable across GitHub Pages
// project subpaths and itch.io's HTML5 upload sandbox.
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    outDir: 'dist',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 1800,
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
  },
});
