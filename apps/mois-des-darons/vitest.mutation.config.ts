import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { CORE_TEST_TIMEOUT_MILLISECONDS } from './vitest.timeout.config';

const fromHere = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  test: {
    projects: [
      {
        server: { fs: { strict: false } },
        resolve: {
          alias: {
            '@site': fromHere('./site/src'),
            '@api': fromHere('./api/src'),
            '@domain': fromHere('./domain'),
          },
        },
        test: {
          name: 'pure',
          environment: 'jsdom',
          setupFiles: ['@borso/shared/build/waits-counted-in-turns'],
          include: [
            'domain/**/*.core.test.ts',
            'api/src/**/*.{core,utils,adapter}.test.ts',
            'site/src/**/*.{core,utils,adapter,hook}.test.{ts,tsx}',
          ],
          testTimeout: CORE_TEST_TIMEOUT_MILLISECONDS,
        },
      },
    ],
  },
});
