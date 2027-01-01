import rule from './fixed-is-pinned.js';
import { createRuleTester } from './rule-tester.js';

const fixed = [{ messageId: 'fixed' }];
const shownWhileTyping = [{ messageId: 'shownWhileTyping' }];

// @FollowsBlueprint test-lint-rule
createRuleTester().run('fixed-is-pinned', rule, {
  valid: [
    'const bar = <nav className="pinned inset-x-0 bottom-0 while-typing:hidden" />;',
    'const bar = <nav className="pinned inset-x-0 bottom-0 max-lg:while-typing:hidden" />;',
    'const header = <header className="pinned inset-x-0 top-0" />;',
    'const snackbar = <div className="pinned inset-x-4 bottom-8" />;',
    'const corner = <div className="pinned left-0 bottom-8" />;',
    'const list = <ul className="inset-x-0 bottom-0 table-fixed" />;',
    'const word = "a fixed price";',
  ],
  invalid: [
    { code: 'const bar = <nav className="fixed inset-x-0 bottom-0" />;', errors: fixed },
    { code: 'const bar = <nav className="left-0 right-0 md:fixed bottom-0" />;', errors: fixed },
    { code: "const MENU_CLASS = 'foot:fixed! foot:bottom-2!';", errors: fixed },
    { code: 'const veil = <div className="fixed inset-0" />;', errors: fixed },
    {
      code: 'const bar = <nav className="pinned inset-x-0 bottom-0" />;',
      errors: shownWhileTyping,
    },
    {
      code: 'const bar = <nav className="pinned left-0 right-0 md:bottom-2" />;',
      errors: shownWhileTyping,
    },
  ],
});
