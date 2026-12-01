import { fileURLToPath } from 'node:url';
import { sentryVitePlugin } from '@sentry/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type PluginOption } from 'vite';

const fromHere = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const LOCAL_API_PORT = 3008;
const LOCAL_API_ORIGIN = `http://localhost:${LOCAL_API_PORT}`;
const API_PATH_PREFIXES = [
  '/api',
  '/mcp',
  '/oauth/authorize',
  '/oauth/token',
  '/oauth/register',
  '/oauth/revoke',
  '/.well-known/oauth-',
];
const OUTPUT_DIRECTORY = fromHere('./dist');
const OLDEST_SUPPORTED_BROWSERS = ['es2020', 'safari16.4', 'ios16.4', 'chrome111', 'firefox128'];

function readBuildSetting(name: string): string | undefined {
  const value = process.env[name];
  return value === undefined || value === '' ? undefined : value;
}

const sentryAuthToken = readBuildSetting('SENTRY_AUTH_TOKEN');
const LOCAL_BUILD_VERSION = 'local';
const buildVersion = readBuildSetting('GITHUB_SHA') ?? LOCAL_BUILD_VERSION;

function buildSourceMapUpload(authToken: string): PluginOption {
  const release = readBuildSetting('GITHUB_SHA');
  return sentryVitePlugin({
    authToken,
    org: readBuildSetting('SENTRY_ORG'),
    project: readBuildSetting('SENTRY_PROJECT'),
    telemetry: false,
    ...(release === undefined ? {} : { release: { name: release } }),
    sourcemaps: { filesToDeleteAfterUpload: [`${OUTPUT_DIRECTORY}/**/*.map`] },
  });
}

export default defineConfig({
  root: fromHere('./site'),
  define: {
    __BUILD_VERSION__: JSON.stringify(buildVersion),
  },
  publicDir: fromHere('./site/public'),
  resolve: {
    alias: {
      '@site': fromHere('./site/src'),
      '@api': fromHere('./api/src'),
      '@domain': fromHere('./domain'),
    },
  },
  build: {
    outDir: OUTPUT_DIRECTORY,
    emptyOutDir: true,
    target: OLDEST_SUPPORTED_BROWSERS,
    cssTarget: OLDEST_SUPPORTED_BROWSERS,
    cssMinify: 'lightningcss',
    sourcemap: sentryAuthToken === undefined ? false : 'hidden',
  },
  plugins: [
    react(),
    tailwindcss(),
    ...(sentryAuthToken === undefined ? [] : [buildSourceMapUpload(sentryAuthToken)]),
  ],
  server: {
    port: 5174,
    proxy: Object.fromEntries(API_PATH_PREFIXES.map((prefix) => [prefix, LOCAL_API_ORIGIN])),
  },
});
