import { forEachDescendant } from './ast-walk.js';
import { buildClassStringVisitors, readFileBaseName } from './class-strings.js';

const MESSAGE =
  '`{{token}}` makes a vertical scroll area. No screen scrolls except through one list of the ' +
  'same elements, so cut, tighten or split into tabs until the content fits. When this element ' +
  'holds that one list and the page itself does not scroll, disable the rule on the line and ' +
  'name the list. See the product invariants in docs/standards/05-frontend-architecture.md.';

const SCROLL_UTILITY = /^overflow-(?:y-)?(?:auto|scroll)$/u;
const ARBITRARY_SCROLL_UTILITY = /^overflow-(?:y-)?\[(?:\w+_)?(?:auto|scroll)\]$/u;
const ARBITRARY_SCROLL_PROPERTY = /(?:^|:)(\[overflow(?:-y)?:(?:\w+_)?(?:auto|scroll)\])$/u;
const SCROLL_STYLE_NAMES = new Set(['overflow', 'overflowY']);
const SCROLL_STYLE_VALUE = /(?:^|\s)(?:auto|scroll)$/u;
const DEFAULT_SCROLL_FILES = ['Sheet.tsx', 'sheet.variants.ts'];

function readScrollUtility(token) {
  const unforced = token.replaceAll('!', '');
  const property = ARBITRARY_SCROLL_PROPERTY.exec(unforced);
  if (property !== null) return property[1];
  const utility = unforced.slice(unforced.lastIndexOf(':') + 1);
  const isScroll = SCROLL_UTILITY.test(utility) || ARBITRARY_SCROLL_UTILITY.test(utility);
  return isScroll ? utility : undefined;
}

function findScrollUtility(classNames) {
  return classNames
    .split(/\s+/u)
    .map(readScrollUtility)
    .find((utility) => utility !== undefined);
}

function isStyleAttribute(node) {
  return node.type === 'JSXAttribute' && node.name.name === 'style';
}

function readStyleName(property) {
  return property.computed ? undefined : (property.key.name ?? property.key.value);
}

function isScrollValue(node) {
  return typeof node.value === 'string' && SCROLL_STYLE_VALUE.test(node.value);
}

function hasScrollValue(property) {
  let hasScroll = isScrollValue(property.value);
  forEachDescendant(property.value, (descendant) => {
    hasScroll ||= isScrollValue(descendant);
  });
  return hasScroll;
}

function buildInlineStyleVisitors(onScrollStyle) {
  let styleDepth = 0;
  return {
    JSXAttribute(node) {
      if (isStyleAttribute(node)) styleDepth += 1;
    },
    'JSXAttribute:exit'(node) {
      if (isStyleAttribute(node)) styleDepth -= 1;
    },
    Property(node) {
      if (styleDepth === 0) return;
      const name = readStyleName(node);
      if (SCROLL_STYLE_NAMES.has(name) && hasScrollValue(node)) onScrollStyle(node, name);
    },
  };
}

// @FollowsBlueprint lint-rule
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: { description: 'Forbid vertical scroll containers outside Sheet and the scene views.' },
    schema: [
      {
        type: 'object',
        properties: { scrollFiles: { type: 'array', items: { type: 'string' } } },
        additionalProperties: false,
      },
    ],
    messages: { verticalScroll: MESSAGE },
  },
  create(context) {
    const scrollFiles = context.options[0]?.scrollFiles ?? DEFAULT_SCROLL_FILES;
    if (scrollFiles.includes(readFileBaseName(context.filename))) return {};
    const report = (node, token) =>
      context.report({ node, messageId: 'verticalScroll', data: { token } });
    const classVisitors = buildClassStringVisitors(context, (node, value) => {
      const token = findScrollUtility(value);
      if (token !== undefined) report(node, token);
    });
    const styleVisitors = buildInlineStyleVisitors(report);
    return {
      ...classVisitors,
      ...styleVisitors,
      JSXAttribute(node) {
        classVisitors.JSXAttribute?.(node);
        styleVisitors.JSXAttribute(node);
      },
    };
  },
};
