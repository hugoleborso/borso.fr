import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import {
  coverageGate,
  listRerunTriggers,
  TESTS_OF_GATED_FILES,
} from '../../scripts/vitest-coverage-gate';
import { CORE_TEST_TIMEOUT_MILLISECONDS } from './vitest.timeout.config';

const fromHere = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const workspaceAliases = {
  '@site': fromHere('./site/src'),
  '@api': fromHere('./api/src'),
  '@domain': fromHere('./domain'),
};

const FIRST_GROUP = 0;
const coreSuite = {
  environment: 'node' as const,
  setupFiles: ['@borso/shared/build/waits-counted-in-turns'],
  sequence: { groupOrder: FIRST_GROUP + 1 },
  testTimeout: CORE_TEST_TIMEOUT_MILLISECONDS,
};

// @FollowsBlueprint workspace-test-config
export default defineConfig({
  resolve: { alias: workspaceAliases },
  test: {
    forceRerunTriggers: listRerunTriggers(import.meta.url),
    coverage: coverageGate(),
    maxWorkers: '100%',
    projects: [
      {
        resolve: { alias: workspaceAliases },
        test: {
          name: 'core',
          include: [`{domain,api/src,cdk/test,site/src}/${TESTS_OF_GATED_FILES}`],
          ...coreSuite,
        },
      },
      {
        resolve: { alias: workspaceAliases },
        test: {
          name: 'core-ungated',
          include: [
            'domain/**/*.types.test.ts',
            'cdk/test/**/*.test.ts',
            'site/src/**/*.test.{ts,tsx}',
          ],
          exclude: [TESTS_OF_GATED_FILES],
          globalSetup: ['../../scripts/vitest-cdk-outdir-teardown.js'],
          ...coreSuite,
        },
      },
      {
        resolve: { alias: workspaceAliases },
        test: {
          name: 'back-e2e',
          environment: 'node',
          include: ['api/src/**/*.test.ts', 'test/**/*.test.ts'],
          exclude: [
            'api/src/**/*.core.test.ts',
            'api/src/**/*.utils.test.ts',
            'api/src/**/*.adapter.test.ts',
            'api/src/**/*.schema.test.ts',
          ],
          globalSetup: ['./test/setup-worker-databases.ts'],
          setupFiles: ['./test/worker-database.setup.ts'],
          pool: 'forks',
          maxWorkers: 4,
          sequence: { groupOrder: FIRST_GROUP },
          testTimeout: 30_000,
          hookTimeout: 60_000,
        },
      },
    ],
  },
});
