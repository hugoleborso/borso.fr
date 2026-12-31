import { defineTestConfig } from '@borso/shared/build/closed-network';
import { coverageGate } from '../../scripts/vitest-coverage-gate';

// @FollowsBlueprint workspace-test-config
export default defineTestConfig({
  test: {
    include: ['test/unit/**/*.test.ts', 'src/**/*.test.ts'],
    globalSetup: ['../../scripts/vitest-cdk-outdir-teardown.js'],
    environment: 'node',
    globals: false,
    testTimeout: 60_000,
    coverage: coverageGate({
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.test.ts', 'src/index.ts'],
    }),
  },
});
