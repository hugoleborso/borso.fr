import { defineStrykerConfig } from '../../stryker.shared.js';

export default defineStrykerConfig({
  mutate: [
    'persistence/**/*.core.ts',
    'persistence/**/*.adapter.ts',
    'http/**/*.core.ts',
    'notifications/**/*.core.ts',
    'notifications/**/*.adapter.ts',
  ],
  vitest: { configFile: 'vitest.mutation.config.ts' },
});
