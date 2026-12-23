import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { coverageGate } from '../../scripts/vitest-coverage-gate';

const CONFIG_FILES_THAT_RERUN_EVERY_TEST = ['**/{vitest,vite}.config.*'];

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

const databaseSuite = {
  globalSetup: ['./test/setup-postgres.ts'],
  pool: 'forks' as const,
  maxWorkers: 1,
  fileParallelism: false,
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
 * @BlueprintUsage Use for the vitest configuration of a full stack workspace, where fast pure tests and serial database tests have to share one run.
 * @BlueprintDescription Declares the two suites as projects rather than as separate configurations, so one command covers both, and gives each an explicit `sequence.groupOrder` because vitest refuses to schedule projects that disagree on `maxWorkers` inside a single group and aborts the whole run before a test executes. Coverage sits above the projects, since a run has one coverage configuration shared by all of them, and it is `coverageGate()` from `scripts/vitest-coverage-gate.ts`, whose per-file thresholds name the gated files rather than the whole tree. The pure project runs in Node, and a test that needs a page asks for jsdom in its first line, because building one costs each file more than most of them take to run.
 */
export default defineConfig({
  resolve: { alias: workspaceAliases },
  test: {
    forceRerunTriggers: CONFIG_FILES_THAT_RERUN_EVERY_TEST,
    coverage: coverageGate(),
    maxWorkers: '100%',
    projects: [
      {
        resolve: { alias: workspaceAliases },
        define: { __BUILD_VERSION__: JSON.stringify('test') },
        test: {
          name: 'core',
          environment: 'node',
          include: [
            'domain/**/*.core.test.ts',
            'api/src/**/*.core.test.ts',
            'api/src/**/*.utils.test.ts',
            'api/src/**/*.adapter.test.ts',
            'api/src/**/*.schema.test.ts',
            'api/src/main.test.ts',
            'api/src/mcp/tool-coverage.test.ts',
            'api/src/realtime/stale-scope-coverage.test.ts',
            'api/src/realtime/derived-read-roots.test.ts',
            'cdk/test/**/*.test.ts',
            'site/src/**/*.test.{ts,tsx}',
            'scripts/**/*.core.test.ts',
            'scripts/**/*.adapter.test.ts',
          ],
          globalSetup: ['../../scripts/vitest-cdk-outdir-teardown.js'],
          setupFiles: ['../../scripts/vitest-jsdom-missing-apis.js'],
          sequence: { groupOrder: 0 },
          testTimeout: 60_000,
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
          sequence: { groupOrder: 1 },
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
          sequence: { groupOrder: 2 },
        },
      },
    ],
  },
});
