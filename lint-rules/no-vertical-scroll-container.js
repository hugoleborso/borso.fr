import { buildClassStringVisitors, readFileBaseName, splitClassTokens } from './class-strings.js';

const MESSAGE =
  '`{{token}}` makes a vertical scroll area. No screen scrolls except through one list of the ' +
  'same elements, so cut, tighten or split into tabs until the content fits. When this element ' +
  'holds that one list and the page itself does not scroll, disable the rule on the line and ' +
  'name the list. See the product invariants in docs/standards/05-frontend-architecture.md.';

const VERTICAL_SCROLL_UTILITIES = new Set([
  'overflow-auto',
  'overflow-y-auto',
  'overflow-scroll',
  'overflow-y-scroll',
]);
const DEFAULT_SCROLL_FILES = ['Sheet.tsx', 'sheet.variants.ts'];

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
    return buildClassStringVisitors(context, (node, value) => {
      const token = splitClassTokens(value).find((candidate) =>
        VERTICAL_SCROLL_UTILITIES.has(candidate),
      );
      if (token !== undefined)
        context.report({ node, messageId: 'verticalScroll', data: { token } });
    });
  },
};
