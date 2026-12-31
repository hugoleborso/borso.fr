import rule from './no-visual-viewport-in-layout.js';
import { createRuleTester } from './rule-tester.js';

const errors = [{ messageId: 'visualViewport' }];

// @FollowsBlueprint test-lint-rule
createRuleTester().run('no-visual-viewport-in-layout', rule, {
  valid: [
    'const bar = <nav className="fixed bottom-0 inset-x-0 while-typing:hidden" />;',
    "const SHEET_CLASS = 'mt-auto while-typing:pb-[calc(100dvh-var(--visual-viewport-height,100dvh))]';",
    "const SHEET_CLASS = 'lg:while-typing:pb-(--visual-viewport-height)';",
    'const height = window.innerHeight;',
    'const area = host[name];',
    'const area = host[visualViewport];',
    'const barRow = 56;',
    'const { innerHeight, ...rest } = window;',
    {
      code: 'const area = window.visualViewport;',
      filename: 'apps/pragma/site/src/lib/bar.adapter.test.ts',
    },
  ],
  invalid: [
    {
      code: 'const bar = <nav className="fixed bottom-(--visual-viewport-bottom-gap)" />;',
      errors,
    },
    { code: "const SHEET_CLASS = 'mt-auto pb-(--visual-viewport-height)';", errors },
    { code: 'const style = `calc(100dvh - var(--visual-viewport-height))`;', errors },
    { code: 'const area = window.visualViewport;', errors },
    { code: "const area = window['visualViewport'];", errors },
    { code: 'const height = globalThis.visualViewport?.height;', errors },
    { code: 'const { visualViewport } = window;', errors },
    { code: 'const { innerHeight, visualViewport } = window;', errors },
  ],
});
