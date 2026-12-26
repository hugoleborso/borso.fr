import { defineConfig } from 'vitest/config';
import { coverageGate } from '../../scripts/vitest-coverage-gate';

// @FollowsBlueprint workspace-test-config
export default defineConfig({
  test: {
    include: [
      'account-handling/**/*.test.ts',
      'persistence/**/*.test.ts',
      'http/**/*.test.ts',
      'notifications/**/*.test.ts',
      'observability/**/*.test.ts',
      'query-cache/**/*.test.ts',
      'random/**/*.test.ts',
      'settled-value/**/*.test.ts',
    ],
    environment: 'jsdom',
    globals: false,
    coverage: coverageGate(),
  },
});
