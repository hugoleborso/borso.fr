import { buildClassStringVisitors } from './class-strings.js';

const PINNED =
  '`fixed` counts from the page, not from the glass. When iOS believes a keyboard is open, a scroll ' +
  'slides the page under the glass and every `fixed` element with it: a bar at `bottom-0` ends up in ' +
  'the middle of the screen. Write `pinned` instead, from `@borso/shared/styles/pinned`, and keep the ' +
  'other classes. See docs/standards/08-styling.md.';
const SHOWN_WHILE_TYPING =
  'This bar stays while a field is typed in, and floats above the keyboard. Add ' +
  '`while-typing:hidden` to the same string. See docs/standards/08-styling.md.';

const readUtility = (token) => token.slice(token.lastIndexOf(':') + 1).replaceAll('!', '');
const SIDES = [['inset-x-0'], ['left-0', 'right-0']];

function isFullWidthBottomBar(utilities) {
  return (
    utilities.includes('pinned') &&
    utilities.some((utility) => utility.startsWith('bottom-')) &&
    SIDES.some((sides) => sides.every((side) => utilities.includes(side)))
  );
}

// @FollowsBlueprint lint-rule
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: { description: 'Require `pinned` for `fixed`, and a bottom bar to hide while typing.' },
    schema: [],
    messages: { fixed: PINNED, shownWhileTyping: SHOWN_WHILE_TYPING },
  },
  create(context) {
    return buildClassStringVisitors(context, (node, value) => {
      const tokens = value.split(/\s+/u);
      const utilities = tokens.map(readUtility);
      if (utilities.includes('fixed')) context.report({ node, messageId: 'fixed' });
      const isHidden = tokens.some((token) => token.endsWith('while-typing:hidden'));
      if (isFullWidthBottomBar(utilities) && !isHidden) {
        context.report({ node, messageId: 'shownWhileTyping' });
      }
    });
  },
};
