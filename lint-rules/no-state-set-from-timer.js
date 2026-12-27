import { forEachDescendant } from './ast-walk.js';
import { isStateSetterCall } from './no-server-state-in-use-state.js';
import { isSiteFile } from './site-paths.js';

const MESSAGE =
  'This timer sets React state, and it outlives its component: it fires after the screen has closed, ' +
  'and in a test after jsdom is gone, which fails the whole run. Hold the value in `useSettledValue` ' +
  'of @borso/shared, whose timer ends with its component. See docs/standards/07-state-and-effects.md.';

const DELAYING_FUNCTIONS = new Set(['setTimeout', 'debounce']);

function readCalleeName({ callee }) {
  return callee.type === 'MemberExpression' ? callee.property.name : callee.name;
}

// @FollowsBlueprint lint-rule
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: { description: 'Forbid a timer or a debounce that sets React state.' },
    schema: [],
    messages: { stateSetFromTimer: MESSAGE },
  },
  create(context) {
    if (!isSiteFile(context.filename)) return {};
    return {
      CallExpression(node) {
        if (!DELAYING_FUNCTIONS.has(readCalleeName(node))) return;
        const [callback] = node.arguments;
        let isStateSet = callback?.type === 'Identifier' && /^set[A-Z]/.test(callback.name);
        forEachDescendant({ callback }, (descendant) => {
          isStateSet ||= isStateSetterCall(descendant);
        });
        if (isStateSet) context.report({ node, messageId: 'stateSetFromTimer' });
      },
    };
  },
};
