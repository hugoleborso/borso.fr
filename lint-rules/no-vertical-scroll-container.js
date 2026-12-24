import { forEachDescendant } from './ast-walk.js';
import { buildClassStringVisitors, readFileBaseName } from './class-strings.js';
import { readAppSlug } from './site-paths.js';

const MESSAGE =
  '`{{token}}` makes a vertical scroll area, and only the shared style sheet gives one. Render the ' +
  'list with ScrollList, the long text with TextViewer or the panel with Sheet, which carry the ' +
  '`data-scrolls` mark, and else cut, tighten or split into tabs until the content fits. No line ' +
  'takes an exception. See the product invariants in docs/standards/05-frontend-architecture.md.';

const UNCONVERTED_MESSAGE =
  '`{{token}}` makes a vertical scroll area. No screen scrolls except through one list of the ' +
  'same elements, so cut, tighten or split into tabs until the content fits. When this element ' +
  'holds that one list and the page itself does not scroll, disable the rule on the line and ' +
  'name the list. See the product invariants in docs/standards/05-frontend-architecture.md.';

const SCROLL_UTILITY = /^overflow-(?:y-)?(?:auto|scroll)$/u;
const ARBITRARY_SCROLL_UTILITY = /^overflow-(?:y-)?\[(?:\w+_)?(?:auto|scroll)\]$/u;
const ARBITRARY_SCROLL_PROPERTY = /(?:^|:)(\[overflow(?:-y)?:(?:\w+_)?(?:auto|scroll)\])$/u;
const SCROLL_STYLE_NAMES = new Set(['overflow', 'overflowY']);
const SCROLL_STYLE_VALUE = /(?:^|\s)(?:auto|scroll)$/u;
const UNCONVERTED_SCROLL_FILES = new Set(['Sheet.tsx', 'sheet.variants.ts']);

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
    docs: { description: 'Forbid vertical scroll containers that no shared mark makes.' },
    schema: [
      {
        type: 'object',
        properties: { unconvertedApps: { type: 'array', items: { type: 'string' } } },
        additionalProperties: false,
      },
    ],
    messages: { verticalScroll: MESSAGE, unconvertedVerticalScroll: UNCONVERTED_MESSAGE },
  },
  create(context) {
    const unconvertedApps = context.options[0]?.unconvertedApps ?? [];
    const isUnconverted = unconvertedApps.includes(readAppSlug(context.filename));
    if (isUnconverted && UNCONVERTED_SCROLL_FILES.has(readFileBaseName(context.filename)))
      return {};
    const messageId = isUnconverted ? 'unconvertedVerticalScroll' : 'verticalScroll';
    const report = (node, token) => context.report({ node, messageId, data: { token } });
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
