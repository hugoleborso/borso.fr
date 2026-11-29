import { defineStrykerConfig } from '../../stryker.shared.js';

export default defineStrykerConfig({
  mutate: ['persistence/**/*.core.ts', 'persistence/**/*.adapter.ts'],
  vitest: { configFile: 'vitest.mutation.config.ts' },
});
