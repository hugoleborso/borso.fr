import { fileURLToPath } from 'node:url';
import { defineTestConfig } from '@borso/shared/build/closed-network';

const fromHere = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// @FollowsBlueprint workspace-test-config
export default defineTestConfig({
  test: {
    projects: [
      {
        resolve: {
          alias: {
            '@': fromHere('./site/src'),
            '@api': fromHere('./api/src'),
            '@domain': fromHere('./domain'),
          },
        },
        test: {
          name: 'pure',
          environment: 'jsdom',
          globals: true,
          setupFiles: ['./site/src/test-setup.ts'],
          include: [
            'domain/**/*.core.test.ts',
            'api/src/**/*.{core,utils,adapter}.test.ts',
            'site/src/**/*.{core,utils,adapter,hook}.test.{ts,tsx}',
            'scripts/**/*.core.test.ts',
            'scripts/**/*.adapter.test.ts',
          ],
          testTimeout: 30_000,
        },
      },
    ],
  },
});
