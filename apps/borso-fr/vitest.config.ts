import { defineConfig } from 'vitest/config';
import { coverageGate, listRerunTriggers } from '../../scripts/vitest-coverage-gate';

// @FollowsBlueprint workspace-test-config
export default defineConfig({
  test: {
    forceRerunTriggers: listRerunTriggers(import.meta.url),
    maxWorkers: '100%',
    environment: 'node',
    setupFiles: ['@borso/shared/build/waits-counted-in-turns', './site/src/test-setup.ts'],
    include: ['site/src/**/*.test.{ts,tsx}'],
    coverage: coverageGate(),
  },
});
