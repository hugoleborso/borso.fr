import { createRuleTester } from './rule-tester.js';
import rule from './test-config-closes-the-network.js';

const open = [{ messageId: 'open' }];
const vitest = 'apps/pragma/vitest.browser.config.ts';
const stryker = 'apps/pragma/stryker.config.js';

// @FollowsBlueprint test-lint-rule
createRuleTester().run('test-config-closes-the-network', rule, {
  valid: [
    { filename: vitest, code: 'export default defineTestConfig({ test: {} });' },
    { filename: stryker, code: 'export default defineStrykerConfig({ mutate: [] });' },
    { filename: 'apps/pragma/vitest.timeout.config.ts', code: 'export const TIMEOUT = 1;' },
    { filename: vitest, code: "import { mergeConfig } from 'vitest/config';" },
    { filename: 'apps/pragma/site/src/App.tsx', code: 'export default {};' },
  ],
  invalid: [
    { filename: vitest, code: 'export default defineConfig({ test: {} });', errors: open },
    { filename: vitest, code: 'export default { test: {} };', errors: open },
    { filename: 'vitest.screens.config.ts', code: 'export default {};', errors: open },
    { filename: stryker, code: "export default { testRunner: 'vitest' };", errors: open },
    {
      filename: 'apps/pragma/vite.config.ts',
      code: "import { defineConfig } from 'vitest/config';",
      errors: open,
    },
  ],
});
