import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import {
  coverageGate,
  listRerunTriggers,
  TESTS_OF_GATED_FILES,
} from '../../scripts/vitest-coverage-gate';

const fromHere = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const PURE_TEST_FILES = [
  'api/src/**/*.core.test.ts',
  'api/src/**/*.utils.test.ts',
  'api/src/**/*.adapter.test.ts',
  'api/src/**/*.schema.test.ts',
  'api/src/main.test.ts',
  'api/src/mcp/tool-coverage.test.ts',
  'api/src/realtime/stale-scope-coverage.test.ts',
  'api/src/realtime/derived-read-roots.test.ts',
];

const ASSISTANT_TEST_FILES = [
  'api/src/mcp/**/*.test.ts',
  'api/src/oauth/**/*.test.ts',
  'api/src/**/*-tools.controller.test.ts',
];

const FIRST_GROUP = 0;
const coreSuite = {
  environment: 'node' as const,
  setupFiles: [
    '@borso/shared/build/jsdom-missing-apis',
    '@borso/shared/build/waits-counted-in-turns',
  ],
  sequence: { groupOrder: FIRST_GROUP + 1 },
  testTimeout: 60_000,
};
const databaseSuite = {
  globalSetup: ['./test/setup-worker-databases.ts'],
  setupFiles: ['@borso/shared/build/clear-of-midnight', './test/worker-database.setup.ts'],
  pool: 'forks' as const,
  maxWorkers: 4,
  sequence: { groupOrder: FIRST_GROUP },
  testTimeout: 30_000,
  hookTimeout: 60_000,
};

const workspaceAliases = {
  '@site': fromHere('./site/src'),
  '@api': fromHere('./api/src'),
  '@domain': fromHere('./domain'),
};

/**
 * @Blueprint workspace-test-config
 * @BlueprintName Workspace Test Configuration
 * @BlueprintUsage Use for the vitest configuration of a full stack workspace, where fast pure tests and database tests have to share one run.
 * @BlueprintDescription Declares the two suites as projects rather than as separate configurations, so one command covers both, and gives each an explicit `sequence.groupOrder` because vitest refuses to schedule projects that disagree on `maxWorkers` inside a single group and aborts the whole run before a test executes. The database projects share the first group, because each worker owns the database its number names, and vitest frees the last number of a group once the next group has started, which would put two workers on one database. Coverage sits above the projects, since a run has one coverage configuration shared by all of them, and it is `coverageGate()` from `scripts/vitest-coverage-gate.ts`, whose per-file thresholds name the gated files rather than the whole tree. The pure project runs in Node, and a test that needs a page asks for jsdom in its first line, because building one costs each file more than most of them take to run. The pure suite is two projects, so CI collects coverage over the tests of the gated files alone: `core` holds those, `core-ungated` holds every other pure test, and no gated file waits for one of them to reach its threshold.
 */
export default defineConfig({
  resolve: { alias: workspaceAliases },
  test: {
    forceRerunTriggers: listRerunTriggers(import.meta.url),
    coverage: coverageGate(),
    maxWorkers: '100%',
    projects: [
      {
        resolve: { alias: workspaceAliases },
        define: { __BUILD_VERSION__: JSON.stringify('test') },
        test: {
          name: 'core',
          include: [`{domain,api/src,cdk/test,scripts,site/src}/${TESTS_OF_GATED_FILES}`],
          ...coreSuite,
        },
      },
      {
        resolve: { alias: workspaceAliases },
        define: { __BUILD_VERSION__: JSON.stringify('test') },
        test: {
          name: 'core-ungated',
          include: [
            'api/src/main.test.ts',
            'api/src/mcp/tool-coverage.test.ts',
            'api/src/realtime/stale-scope-coverage.test.ts',
            'api/src/realtime/derived-read-roots.test.ts',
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
          exclude: [...PURE_TEST_FILES, ...ASSISTANT_TEST_FILES],
          ...databaseSuite,
        },
      },
      {
        resolve: { alias: workspaceAliases },
        test: {
          name: 'back-e2e-assistants',
          environment: 'node',
          include: ASSISTANT_TEST_FILES,
          exclude: PURE_TEST_FILES,
          ...databaseSuite,
        },
      },
    ],
  },
});
