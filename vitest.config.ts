import { defineConfig } from 'vitest/config';
import {
  coverageGate,
  listFilesThatRerunEveryTest,
  PURE_FILES,
} from './scripts/vitest-coverage-gate';

export default defineConfig({
  test: {
    forceRerunTriggers: ['./', './apps/*/'].flatMap((folder) =>
      listFilesThatRerunEveryTest(new URL(folder, import.meta.url).href),
    ),
    include: ['lint-rules/**/*.test.js', 'scripts/**/*.test.ts'],
    environment: 'node',
    setupFiles: ['scripts/git-hook-variables-cleared.setup.ts'],
    coverage: coverageGate({ include: [`scripts/${PURE_FILES}`] }),
  },
});
