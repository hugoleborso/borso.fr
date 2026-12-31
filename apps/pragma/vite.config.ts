import { fileURLToPath } from 'node:url';
import { sentryVitePlugin } from '@sentry/vite-plugin';
import { readAnswerShapes } from '@borso/shared/build/answer-shapes';
import { OLDEST_SUPPORTED_BROWSERS } from '@borso/shared/build/browser-floor';
import { proxyToLocalApi } from '@borso/shared/build/local-api-proxy';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, type PluginOption } from 'vite';

const fromHere = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const LOCAL_API_PORT = 3008;
const LOCAL_SITE_PORT = 5174;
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
const OUTPUT_DIRECTORY = fromHere('./dist');

function readBuildSetting(name: string): string | undefined {
  const value = process.env[name];
  return value === undefined || value === '' ? undefined : value;
}

const BAND_DATA_PACKAGES = '/node_modules/@tanstack/';
const STAGE_SCENE_MODULE = fromHere('./site/src/lib/stage-scene.adapter.ts');

function selectBandDataChunk(moduleId: string): string | undefined {
  return moduleId.includes(BAND_DATA_PACKAGES) ? 'band-data' : undefined;
}

function nameStageSceneInEntryPoint(): PluginOption {
  return {
    name: 'pragma-name-stage-scene-in-entry-point',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (_html, { bundle }) => {
        const stageScene = Object.values(bundle ?? {}).find(
          (file) => file.type === 'chunk' && file.facadeModuleId === STAGE_SCENE_MODULE,
        );
        if (stageScene === undefined) throw new Error('the build has no stage-scene file');
        const href = `/${stageScene.fileName}`;
        return [{ tag: 'link', attrs: { rel: 'prefetch', href }, injectTo: 'head' }];
      },
    },
  };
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
    rollupOptions: { output: { manualChunks: selectBandDataChunk } },
    sourcemap: sentryAuthToken === undefined ? false : 'hidden',
  },
  plugins: [
    react(),
    tailwindcss(),
    readAnswerShapes(fromHere('./')),
    nameStageSceneInEntryPoint(),
    ...(sentryAuthToken === undefined ? [] : [buildSourceMapUpload(sentryAuthToken)]),
  ],
  server: {
    port: LOCAL_SITE_PORT,
    proxy: Object.fromEntries(API_PATH_PREFIXES.map((prefix) => [prefix, LOCAL_API])),
  },
});
