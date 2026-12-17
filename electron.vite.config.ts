import { resolve } from 'node:path';
import { defineConfig } from 'electron-vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  main: {
    build: {
      lib: { entry: resolve('src/presentation/main.ts') },
      rollupOptions: { external: ['node-pty'] },
    },
  },
  preload: {
    build: { lib: { entry: resolve('src/presentation/preload.ts') } },
  },
  renderer: {
    root: resolve('src/renderer'),
    build: { rollupOptions: { input: resolve('src/renderer/index.html') } },
    plugins: [svelte()],
  },
});
