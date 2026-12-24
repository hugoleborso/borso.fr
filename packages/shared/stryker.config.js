import { defineStrykerConfig } from '../../stryker.shared.js';

export default defineStrykerConfig({
  mutate: [
    'account-handling/**/*.core.ts',
    'account-handling/**/*.utils.ts',
    'account-handling/**/*.adapter.ts',
    'persistence/**/*.core.ts',
    'persistence/**/*.adapter.ts',
    'http/**/*.core.ts',
    'notifications/**/*.core.ts',
    'notifications/**/*.adapter.ts',
    'observability/**/*.core.ts',
    'interface/**/*.core.ts',
    'interface/**/*.adapter.ts',
    'random/**/*.utils.ts',
  ],
  vitest: { configFile: 'vitest.mutation.config.ts' },
});
