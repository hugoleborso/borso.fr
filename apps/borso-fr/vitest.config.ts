import { defineConfig } from 'vitest/config';
import { coverageGate, listFilesThatRerunEveryTest } from '../../scripts/vitest-coverage-gate';

// @FollowsBlueprint workspace-test-config
export default defineConfig({
  test: {
    forceRerunTriggers: listFilesThatRerunEveryTest(import.meta.url),
    maxWorkers: '100%',
    environment: 'node',
    setupFiles: ['./site/src/test-setup.ts'],
    include: ['site/src/**/*.test.{ts,tsx}'],
    coverage: coverageGate(),
  },
});
