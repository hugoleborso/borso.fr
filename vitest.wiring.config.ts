import { existsSync, globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig } from 'vitest/config';

const SITE_TESTS = 'site/src/**/*.test.{ts,tsx}';
const READS_SOURCE_AS_TEXT = /\?raw|readFileSync|import\.meta\.glob/u;
const OPENS_EVERY_SCREEN = /kept-routes|one-missing-read|BAND_COLLECTION_NAMES/u;
const TEST_SETUP = './site/src/test-setup.ts';

const workspace = process.cwd();
const own = readFileSync(join(workspace, 'vitest.config.ts'), 'utf8');

function isUnfitToGradeAWire(file: string): boolean {
  const source = readFileSync(join(workspace, file), 'utf8');
  return READS_SOURCE_AS_TEXT.test(source) || OPENS_EVERY_SCREEN.test(source);
}

export default defineConfig({
  root: workspace,
  server: { fs: { strict: false } },
  define: { __BUILD_VERSION__: JSON.stringify('test') },
  resolve: {
    alias: {
      '@site': join(workspace, 'site/src'),
      '@api': join(workspace, 'api/src'),
      '@domain': join(workspace, 'domain'),
      ...(own.includes("'@': ") ? { '@': join(workspace, 'site/src') } : {}),
    },
  },
  test: {
    globals: own.includes('globals: true'),
    environment: own.includes("environment: 'jsdom'") ? 'jsdom' : 'node',
    include: [SITE_TESTS],
    exclude: globSync(SITE_TESTS, { cwd: workspace }).filter(isUnfitToGradeAWire),
    setupFiles: [
      ...(own.includes('jsdom-missing-apis') ? ['@borso/shared/build/jsdom-missing-apis'] : []),
      ...(existsSync(join(workspace, TEST_SETUP)) ? [TEST_SETUP] : []),
    ],
    testTimeout: 60_000,
  },
});
