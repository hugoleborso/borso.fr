import { defineStrykerConfig } from '../../stryker.shared.js';

export default defineStrykerConfig({
  mutate: [
    '*/**/*.core.ts',
    '*/**/*.utils.ts',
    '*/**/*.adapter.ts',
    '!node_modules/**',
    'persistence/database/lock-waiters.test-utils.ts',
    'settled-value/settled-value.setup.ts',
  ],
  vitest: { configFile: 'vitest.mutation.config.ts' },
});
