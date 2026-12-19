import { defineStrykerConfig } from '../../stryker.shared.js';

export default defineStrykerConfig({
  mutate: ['site/src/**/*.{core,utils,adapter,hook}.ts'],
  vitest: { configFile: 'vitest.mutation.config.ts' },
});
