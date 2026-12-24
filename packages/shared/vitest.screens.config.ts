import { fileURLToPath } from 'node:url';
import { playwright } from '@vitest/browser-playwright';
import { loadConfigFromFile, mergeConfig, type UserConfig } from 'vite';
import { defineConfig } from 'vitest/config';

const fromHere = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const { APP: app = 'pragma' } = process.env;

const PAGES_AT_ONCE = 4;
const appFolder = fromHere(`../../apps/${app}`);
const loaded = await loadConfigFromFile(
  { command: 'serve', mode: 'test' },
  `${appFolder}/vite.config.ts`,
);
if (loaded === null) throw new Error(`${app} has no vite.config.ts`);
const { plugins, define, publicDir } = loaded.config;
const appConfig: UserConfig = {
  ...(plugins === undefined ? {} : { plugins }),
  ...(define === undefined ? {} : { define }),
  ...(publicDir === undefined ? {} : { publicDir }),
};

// @FollowsBlueprint workspace-test-config
export default defineConfig(
  mergeConfig(appConfig, {
    root: `${appFolder}/site`,
    server: { fs: { allow: [fromHere('../..')] } },
    resolve: {
      alias: {
        '@site': `${appFolder}/site/src`,
        '@api': `${appFolder}/api/src`,
        '@domain': `${appFolder}/domain`,
      },
      dedupe: ['react', 'react-dom'],
    },
    test: {
      dir: `${appFolder}/test/screens`,
      include: ['**/*.browser.tsx'],
      setupFiles: [`${appFolder}/test/screens/fixed-clock.setup.ts`],
      maxWorkers: PAGES_AT_ONCE,
      testTimeout: 15_000,
      browser: {
        enabled: true,
        headless: true,
        screenshotFailures: false,
        provider: playwright({
          launchOptions: {
            args: [
              '--use-gl=swiftshader',
              '--enable-unsafe-swiftshader',
              '--use-fake-ui-for-media-stream',
              '--use-fake-device-for-media-stream',
              '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost',
            ],
          },
          contextOptions: { locale: 'fr-FR', reducedMotion: 'reduce' },
        }),
        instances: [{ browser: 'chromium' as const }],
      },
    },
  }),
);
