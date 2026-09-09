import { sites } from '@openai/sites-vite-plugin';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [sites()],
  build: {
    emptyOutDir: false,
    outDir: 'dist/server',
    rollupOptions: {
      output: {
        entryFileNames: 'index.js',
        format: 'es',
      },
    },
    ssr: resolve(import.meta.dirname, 'src/site-worker.ts'),
    target: 'es2022',
  },
  ssr: {
    noExternal: true,
  },
});
