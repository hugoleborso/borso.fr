import { fileURLToPath } from 'node:url';
import { readAnswerShapes } from '@borso/shared/build/answer-shapes';
import { OLDEST_SUPPORTED_BROWSERS } from '@borso/shared/build/browser-floor';
import { proxyToLocalApi } from '@borso/shared/build/local-api-proxy';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const fromHere = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const LOCAL_API_PORT = 3012;
const LOCAL_SITE_PORT = 5182;
const LOCAL_API = proxyToLocalApi(LOCAL_API_PORT, LOCAL_SITE_PORT);
const API_PATH_PREFIXES = [
  '/api',
  '/mcp',
  '/oauth/authorize',
  '/oauth/token',
  '/oauth/register',
  '/oauth/revoke',
  '/.well-known/oauth-',
];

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
  },
  plugins: [react(), tailwindcss(), readAnswerShapes(fromHere('./'))],
  server: {
    port: LOCAL_SITE_PORT,
    proxy: Object.fromEntries(API_PATH_PREFIXES.map((prefix) => [prefix, LOCAL_API])),
  },
});
