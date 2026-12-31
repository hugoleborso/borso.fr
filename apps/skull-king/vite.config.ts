import { fileURLToPath } from 'node:url';
import { readAnswerShapes } from '@borso/shared/build/answer-shapes';
import { proxyToLocalApi } from '@borso/shared/build/local-api-proxy';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const fromHere = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const LOCAL_API_PORT = 3006;
const LOCAL_SITE_PORT = 5178;

export default defineConfig({
  root: fromHere('./site'),
  publicDir: fromHere('./site/public'),
  resolve: {
    alias: {
      '@site': fromHere('./site/src'),
      '@api': fromHere('./api/src'),
      '@domain': fromHere('./domain'),
    },
  },
  build: {
    outDir: fromHere('./dist'),
    emptyOutDir: true,
  },
  plugins: [react(), tailwindcss(), readAnswerShapes(fromHere('./'))],
  server: {
    port: LOCAL_SITE_PORT,
    proxy: {
      '/api': proxyToLocalApi(LOCAL_API_PORT, LOCAL_SITE_PORT),
    },
  },
});
