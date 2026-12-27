import rule from './no-state-set-from-timer.js';
import { createRuleTester } from './rule-tester.js';

const errors = [{ messageId: 'stateSetFromTimer' }];

// @FollowsBlueprint test-lint-rule
createRuleTester().run('no-state-set-from-timer', rule, {
  valid: [
    'const timer = setTimeout(saveWaiting, delayMilliseconds);',
    'setTimeout(() => settleNow(value), delayMs);',
    'setTimeout(() => { reconnectTimer = setTimeout(open, 100); }, 100);',
    'const { settleLater } = useSettledValue("", DELAY_MS); settleLater("a");',
    'const onChange = (event) => setQuery(event.target.value);',
    'setTimeout();',
  ],
  invalid: [
    { code: 'timer.current = setTimeout(() => { setOffered(null); }, 100);', errors },
    { code: 'window.setTimeout(() => setFeedback(null), 100);', errors },
    { code: 'setTimeout(setIsOpen, 100, false);', errors },
    { code: 'useMemo(() => debounce((title) => setSearchedTitle(title), 400), []);', errors },
  ],
});

createRuleTester('packages/shared/settled-value/settled-value.setup.ts', { jsx: false }).run(
  'no-state-set-from-timer (outside a site)',
  rule,
  { valid: ['setTimeout(() => setOffered(null), 100);'], invalid: [] },
);
