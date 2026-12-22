import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { OPENINGS_CACHE_VERSION } from './site/src/config/openingsCacheVersion';
import { STOCKFISH_DISTRIBUTION } from './site/src/opponent/stockfish-distribution.core';

const fromHere = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const openingsCacheName = `openings-cache-${OPENINGS_CACHE_VERSION}`;
const stockfishCacheName = `stockfish-${STOCKFISH_DISTRIBUTION.version}`;

const LOCAL_API_PORT = 3005;

export default defineConfig({
  root: fromHere('./site'),
  publicDir: fromHere('./site/public'),
  resolve: {
    alias: {
      '@': fromHere('./site/src'),
      '@api': fromHere('./api/src'),
      '@domain': fromHere('./domain'),
    },
  },
  build: {
    outDir: fromHere('./dist'),
    emptyOutDir: true,
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'favicon.svg',
        'apple-touch-icon.png',
        'pawns/*.svg',
        'pieces/{veillee,arcade,stickers,grenadine}/*.svg',
        'decks.json',
        'training/puzzles/*.json',
      ],
      manifest: {
        name: 'Borsouvertures',
        short_name: 'Borsouvertures',
        start_url: '/',
        display: 'standalone',
        background_color: '#123a30',
        theme_color: '#123a30',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2}'],
        globIgnores: ['**/stockfish/**'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/pieces/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'pieces',
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/stockfish/'),
            handler: 'CacheFirst',
            options: {
              cacheName: stockfishCacheName,
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: ({ url }) => url.pathname.endsWith('/openings.json'),
            handler: 'CacheFirst',
            options: {
              cacheName: openingsCacheName,
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: ({ request }) =>
              request.destination === 'script' ||
              request.destination === 'style' ||
              request.destination === 'document',
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'app-shell' },
          },
        ],
      },
    }),
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': `http://localhost:${LOCAL_API_PORT}`,
    },
  },
});
