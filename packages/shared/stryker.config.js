import { defineStrykerConfig } from '../../stryker.shared.js';

export default defineStrykerConfig({
  mutate: [
    'account-handling/**/*.core.ts',
    'account-handling/**/*.utils.ts',
    'account-handling/**/*.adapter.ts',
    'persistence/**/*.core.ts',
    'persistence/**/*.adapter.ts',
    'crypto/**/*.utils.ts',
    'http/**/*.core.ts',
    'oauth/**/*.core.ts',
    'notifications/**/*.core.ts',
    'notifications/**/*.adapter.ts',
    'observability/**/*.core.ts',
    'observability/**/*.adapter.ts',
    'random/**/*.utils.ts',
    'settled-value/**/*.setup.ts',
  ],
  vitest: { configFile: 'vitest.mutation.config.ts' },
});
