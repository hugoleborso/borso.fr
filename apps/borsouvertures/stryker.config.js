import { defineStrykerConfig } from '../../stryker.shared.js';

export default defineStrykerConfig({
  mutate: [
    'site/src/**/*.{core,utils,adapter,hook}.ts',
    'domain/**/*.core.ts',
    'api/src/**/*.{core,utils,adapter}.ts',
    'scripts/**/*.core.ts',
    'scripts/**/*.adapter.ts',
  ],
  vitest: { configFile: 'vitest.mutation.config.ts' },
});
