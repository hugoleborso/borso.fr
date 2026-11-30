import { defineConfig, mergeConfig } from 'vitest/config';
import { coverageGate } from '../../scripts/vitest-coverage-gate';
import mutationConfig from './vitest.mutation.config';

export default mergeConfig(
  mutationConfig,
  defineConfig({
    test: {
      coverage: coverageGate(),
    },
  }),
);
