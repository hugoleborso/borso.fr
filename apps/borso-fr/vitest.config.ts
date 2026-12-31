import { defineTestConfig } from '@borso/shared/build/closed-network';
import { coverageGate, listRerunTriggers } from '../../scripts/vitest-coverage-gate';

// @FollowsBlueprint workspace-test-config
export default defineTestConfig({
  test: {
    forceRerunTriggers: listRerunTriggers(import.meta.url),
    maxWorkers: '100%',
    environment: 'node',
    setupFiles: ['./site/src/test-setup.ts'],
    include: ['site/src/**/*.test.{ts,tsx}'],
    coverage: coverageGate(),
  },
});
