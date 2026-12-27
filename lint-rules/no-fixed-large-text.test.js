import rule from './no-fixed-large-text.js';
import { createRuleTester } from './rule-tester.js';

// @FollowsBlueprint test-lint-rule
createRuleTester().run('no-fixed-large-text', rule, {
  valid: [
    'const row = <p className="text-[13px] type-26 text-4xl">{title}</p>;',
    'const poster = <p className="text-[11.3em] text-[min(3rem,20cqi)]">{title}</p>;',
    'const label = <span title="text-[40px]">{text}</span>;',
  ],
  invalid: [
    {
      code: 'const score = <b className="font-heading text-[36px]">{score}</b>;',
      errors: [{ messageId: 'fixed', data: { token: 'text-[36px]', px: '36' } }],
    },
    {
      code: 'const TITLE_CLASS = "text-[13px] lg:text-[1.625rem]";',
      errors: [{ messageId: 'fixed', data: { token: 'text-[1.625rem]', px: '26' } }],
    },
  ],
});
