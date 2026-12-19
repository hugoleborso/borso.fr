import { defineStrykerConfig } from '../../stryker.shared.js';

export default defineStrykerConfig({
  mutate: [
    'domain/**/*.core.ts',
    'api/src/**/*.{core,utils,adapter}.ts',
    'site/src/**/*.{core,utils,adapter,hook}.ts',
    'scripts/**/*.core.ts',
    'scripts/**/*.adapter.ts',
  ],
  vitest: { configFile: 'vitest.mutation.config.ts' },
});
