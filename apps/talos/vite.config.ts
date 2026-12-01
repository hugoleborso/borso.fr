import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { OLDEST_SUPPORTED_BROWSERS } from '@borso/shared/build/browser-floor';
import { defineConfig } from 'vite';

const fromHere = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const LOCAL_API_PORT = 3009;
const API_PATH_PREFIXES = [
  '/api',
  '/oauth/authorize',
  '/oauth/token',
  '/oauth/register',
  '/oauth/revoke',
  '/.well-known',
  '/mcp',
];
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
  plugins: [react(), tailwindcss()],
  server: {
    port: 5180,
    proxy: Object.fromEntries(
      API_PATH_PREFIXES.map((prefix) => [prefix, `http://localhost:${LOCAL_API_PORT}`]),
    ),
  },
});
