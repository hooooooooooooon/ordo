import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';
import { THEME_BOOTSTRAP } from './app/client/theme.ts';

export default defineConfig({
  plugins: [
    tailwindcss(),
    {
      name: 'ordo-theme-bootstrap',
      transformIndexHtml: () => [
        { tag: 'script', children: THEME_BOOTSTRAP, injectTo: 'head-prepend' },
      ],
    },
  ],
  resolve: { alias: { '~': fileURLToPath(new URL('./app', import.meta.url)) } },
  publicDir: false,
  esbuild: { jsx: 'automatic' },
  build: {
    outDir: 'build/offline',
    emptyOutDir: true,
    rollupOptions: { input: 'offline.html' },
  },
});
