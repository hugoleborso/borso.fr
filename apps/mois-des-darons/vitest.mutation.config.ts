import { fileURLToPath } from 'node:url';
import { defineTestConfig } from '@borso/shared/build/closed-network';
import { CORE_TEST_TIMEOUT_MILLISECONDS } from './vitest.timeout.config';

const fromHere = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineTestConfig({
  test: {
    projects: [
      {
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
