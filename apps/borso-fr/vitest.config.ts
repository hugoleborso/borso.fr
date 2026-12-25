import { defineConfig } from 'vitest/config';
import { coverageGate, FILES_THAT_RERUN_EVERY_TEST } from '../../scripts/vitest-coverage-gate';

// @FollowsBlueprint workspace-test-config
export default defineConfig({
  test: {
    forceRerunTriggers: FILES_THAT_RERUN_EVERY_TEST,
    maxWorkers: '100%',
    environment: 'node',
    setupFiles: ['./site/src/test-setup.ts'],
    include: ['site/src/**/*.test.{ts,tsx}'],
    coverage: coverageGate(),
  },
});
