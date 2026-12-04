import { defineConfig } from 'vite';

export default defineConfig({
  publicDir: false,
  esbuild: { jsx: 'automatic' },
  build: {
    outDir: 'build/offline',
    emptyOutDir: true,
    rollupOptions: { input: 'offline.html' },
  },
});
