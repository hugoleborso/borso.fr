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
    'json/**/*.core.ts',
    'modal-dialog/**/*.adapter.ts',
    'oauth/**/*.core.ts',
    'oauth/**/*.utils.ts',
    'oauth/**/*.adapter.ts',
    'notifications/**/*.core.ts',
    'notifications/**/*.utils.ts',
    'notifications/**/*.adapter.ts',
    'observability/**/*.core.ts',
    'observability/**/*.adapter.ts',
    'random/**/*.utils.ts',
    'realtime/**/*.core.ts',
    'realtime/**/*.adapter.ts',
    'settled-value/**/*.setup.ts',
  ],
  vitest: { configFile: 'vitest.mutation.config.ts' },
});
