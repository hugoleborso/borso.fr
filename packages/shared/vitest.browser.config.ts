import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { playwright } from '@vitest/browser-playwright';
import { loadConfigFromFile, mergeConfig, type UserConfig } from 'vite';
import { defineConfig } from 'vitest/config';
import { PHONE_SIZE } from './interface/screen-sizes.core';

const fromHere = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const { APP: app = 'pragma' } = process.env;

const appFolder = fromHere(`../../apps/${app}`);
const siteFolder = `${appFolder}/site/src`;
const translations = ['i18n.setup.ts', 'i18n.ts']
  .map((file) => `${siteFolder}/i18n/${file}`)
  .find((file) => existsSync(file));
if (translations === undefined) throw new Error(`${app} has no translations under site/src/i18n`);

const loaded = await loadConfigFromFile(
  { command: 'serve', mode: 'test' },
  `${appFolder}/vite.config.ts`,
);
if (loaded === null) throw new Error(`${app} has no vite.config.ts`);
const { plugins, define, resolve } = loaded.config;
const appConfig: UserConfig = {
  ...(plugins === undefined ? {} : { plugins }),
  ...(define === undefined ? {} : { define }),
  ...(resolve === undefined ? {} : { resolve }),
};

// @FollowsBlueprint workspace-test-config
export default defineConfig(
  mergeConfig(appConfig, {
    root: `${appFolder}/site`,
    server: { fs: { allow: [fromHere('../..')] } },
    resolve: {
      alias: {
        '@app-translations': translations,
        '@app': siteFolder,
      },
      dedupe: ['react', 'react-dom'],
    },
    test: {
      dir: fromHere('./interface'),
      include: ['**/*.browser.tsx'],
      browser: {
        enabled: true,
        headless: true,
        screenshotFailures: false,
        provider: playwright({ contextOptions: { locale: 'fr-FR', reducedMotion: 'reduce' } }),
        instances: [{ browser: 'chromium' as const, viewport: PHONE_SIZE }],
      },
    },
  }),
);
