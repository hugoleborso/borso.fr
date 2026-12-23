import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { CORE_TEST_TIMEOUT_MILLISECONDS } from './vitest.timeout.config';

const fromHere = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const workspaceAliases = {
  '@site': fromHere('./site/src'),
  '@api': fromHere('./api/src'),
  '@domain': fromHere('./domain'),
};

const TESTS_THAT_RENDER_REACT_AND_NEED_A_DOM = 'site/src/**/*.hook.test.tsx';

export default defineConfig({
  test: {
    projects: [
      {
        resolve: { alias: workspaceAliases },
        test: {
          name: 'pure',
          environment: 'node',
          include: [
            'domain/**/*.core.test.ts',
            'api/src/**/*.core.test.ts',
            'api/src/**/*.utils.test.ts',
            'api/src/**/*.adapter.test.ts',
            'site/src/**/*.{core,utils,adapter}.test.{ts,tsx}',
          ],
          testTimeout: CORE_TEST_TIMEOUT_MILLISECONDS,
        },
      },
      {
        resolve: { alias: workspaceAliases },
        test: {
          name: 'dom',
          environment: 'jsdom',
          include: [TESTS_THAT_RENDER_REACT_AND_NEED_A_DOM],
          testTimeout: CORE_TEST_TIMEOUT_MILLISECONDS,
        },
      },
    ],
  },
});
