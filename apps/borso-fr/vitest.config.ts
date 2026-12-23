import { defineConfig } from 'vitest/config';
import { coverageGate } from '../../scripts/vitest-coverage-gate';

const CONFIG_FILES_THAT_RERUN_EVERY_TEST = ['**/{vitest,vite}.config.*'];

// @FollowsBlueprint workspace-test-config
export default defineConfig({
  test: {
    forceRerunTriggers: CONFIG_FILES_THAT_RERUN_EVERY_TEST,
    maxWorkers: '100%',
    environment: 'node',
    setupFiles: ['./site/src/test-setup.ts'],
    include: ['site/src/**/*.test.{ts,tsx}'],
    coverage: coverageGate(),
  },
});
