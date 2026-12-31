import { toPosixPath } from './site-paths.js';

const MESSAGE =
  '`{{name}}` is the page minus the last keyboard iOS announced, even one of another app: its ' +
  'bottom is not the bottom of the screen. Place an element on the screen with `pinned`, and hide a ' +
  'bottom bar with `while-typing:hidden`. Only a sheet follows the keyboard, through ' +
  '`while-typing:pb-[calc(100dvh-var(--visual-viewport-height,100dvh))]`, which React Aria keeps up to ' +
  'date. See docs/standards/08-styling.md.';

const VIEWPORT_OBJECT = 'visualViewport';
const VIEWPORT_PROPERTY = /--visual-viewport-[\w-]*/u;
const PADDING_WHILE_TYPING = /^(?:[\w-]+:)*while-typing:pb-/u;
const TEST_FILE_PATTERN = /\.(?:test|test-utils)\.[jt]sx?$/u;

function findMisplacedProperty(text) {
  const token = text
    .split(/\s/u)
    .find((part) => VIEWPORT_PROPERTY.test(part) && !PADDING_WHILE_TYPING.test(part));
  return token ?? null;
}

// @FollowsBlueprint lint-rule
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: { description: 'Forbid placing an element from the visible area iOS last announced.' },
    schema: [],
    messages: { visualViewport: MESSAGE },
  },
  create(context) {
    if (TEST_FILE_PATTERN.test(toPosixPath(context.filename))) return {};
    const report = (node, name) =>
      context.report({ node, messageId: 'visualViewport', data: { name } });
    const reportText = (node, text) => {
      const token = findMisplacedProperty(text);
      if (token !== null) report(node, token);
    };
    return {
      MemberExpression(node) {
        const { property } = node;
        const name = node.computed ? property.value : property.name;
        if (name === VIEWPORT_OBJECT) report(node, VIEWPORT_OBJECT);
      },
      ObjectPattern(node) {
        const isRead = node.properties.some((property) => property.key?.name === VIEWPORT_OBJECT);
        if (isRead) report(node, VIEWPORT_OBJECT);
      },
      Literal(node) {
        if (typeof node.value === 'string') reportText(node, node.value);
      },
      TemplateElement(node) {
        reportText(node, node.value.raw);
      },
    };
  },
};
