import { defineConfig } from 'vitest/config';
import {
  coverageGate,
  FILES_THAT_RERUN_EVERY_TEST,
  PURE_FILES,
} from './scripts/vitest-coverage-gate';

export default defineConfig({
  test: {
    forceRerunTriggers: FILES_THAT_RERUN_EVERY_TEST,
    include: ['lint-rules/**/*.test.js', 'scripts/**/*.test.ts'],
    environment: 'node',
    setupFiles: ['scripts/git-hook-variables-cleared.setup.ts'],
    coverage: coverageGate({ include: [`scripts/${PURE_FILES}`] }),
  },
});
