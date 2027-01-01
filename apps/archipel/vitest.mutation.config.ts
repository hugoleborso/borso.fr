import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { BaseSequencer, type TestSpecification } from 'vitest/node';
import { CORE_TEST_TIMEOUT_MILLISECONDS } from './vitest.timeout.config';

class ShortestFileFirstSoABailStopsBeforeTheWholeGames extends BaseSequencer {
  override sort(files: TestSpecification[]): Promise<TestSpecification[]> {
    const lastRunOf = (file: TestSpecification) =>
      this.ctx.cache.getFileTestResults(
        `${file.project.name}:${relative(this.ctx.config.root, file.moduleId)}`,
      );
    const didFailLastRun = (file: TestSpecification) => lastRunOf(file)?.failed === true;
    const lastDuration = (file: TestSpecification) => lastRunOf(file)?.duration ?? 0;
    return Promise.resolve(
      [...files].sort(
        (first, second) =>
          Number(didFailLastRun(second)) - Number(didFailLastRun(first)) ||
          lastDuration(first) - lastDuration(second),
      ),
    );
  }
}

const fromHere = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const workspaceAliases = {
  '@site': fromHere('./site/src'),
  '@api': fromHere('./api/src'),
  '@domain': fromHere('./domain'),
};

const TESTS_THAT_RENDER_REACT_AND_NEED_A_DOM = 'site/src/**/*.hook.test.tsx';

export default defineConfig({
  test: {
    sequence: { sequencer: ShortestFileFirstSoABailStopsBeforeTheWholeGames },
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
        server: { fs: { strict: false } },
        resolve: { alias: workspaceAliases },
        test: {
          name: 'dom',
          environment: 'jsdom',
          setupFiles: ['@borso/shared/build/waits-counted-in-turns'],
          include: [TESTS_THAT_RENDER_REACT_AND_NEED_A_DOM],
          testTimeout: CORE_TEST_TIMEOUT_MILLISECONDS,
        },
      },
    ],
  },
});
