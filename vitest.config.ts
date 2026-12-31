import { defineTestConfig } from './packages/shared/build/closed-network.config';
import { coverageGate, listRerunTriggers, PURE_FILES } from './scripts/vitest-coverage-gate';

export default defineTestConfig({
  test: {
    forceRerunTriggers: ['./', './apps/*/'].flatMap((folder) =>
      listRerunTriggers(new URL(folder, import.meta.url).href),
    ),
    include: ['lint-rules/**/*.test.js', 'scripts/**/*.test.ts'],
    exclude: ['**/node_modules/**', 'scripts/**/*.browser.test.ts'],
    environment: 'node',
    setupFiles: ['scripts/git-hook-variables-cleared.setup.ts'],
    coverage: coverageGate({ include: [`scripts/${PURE_FILES}`] }),
  },
});
