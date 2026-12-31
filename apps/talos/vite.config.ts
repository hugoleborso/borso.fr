import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { readAnswerShapes } from '@borso/shared/build/answer-shapes';
import { OLDEST_SUPPORTED_BROWSERS } from '@borso/shared/build/browser-floor';
import { proxyToLocalApi } from '@borso/shared/build/local-api-proxy';
import { defineConfig } from 'vite';

const fromHere = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const LOCAL_API_PORT = 3009;
const LOCAL_SITE_PORT = 5180;
const API_PATH_PREFIX = '/api';
const REACT_RUNTIME_PACKAGES =
  /\/node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?(?:react|react-dom|scheduler)\//;

function selectVendorChunk(moduleId: string): string | undefined {
  return REACT_RUNTIME_PACKAGES.test(moduleId) ? 'react-runtime' : undefined;
}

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
    target: OLDEST_SUPPORTED_BROWSERS,
    cssTarget: OLDEST_SUPPORTED_BROWSERS,
    cssMinify: 'lightningcss',
    rollupOptions: { output: { manualChunks: selectVendorChunk } },
  },
  plugins: [react(), tailwindcss(), readAnswerShapes(fromHere('./'))],
  server: {
    port: LOCAL_SITE_PORT,
    proxy: { [API_PATH_PREFIX]: proxyToLocalApi(LOCAL_API_PORT, LOCAL_SITE_PORT) },
  },
});
