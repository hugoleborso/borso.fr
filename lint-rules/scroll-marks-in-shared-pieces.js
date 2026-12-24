import { forEachDescendant } from './ast-walk.js';
import { readAppSlug, readComponentBucket } from './site-paths.js';

const MARK_ATTRIBUTE = 'data-scrolls';
const MARK_BUCKETS = new Set(['atoms', 'molecules']);
const SCROLL_KINDS = new Set(['list', 'text', 'field', 'short-phone']);
const EXCEPTION_PATTERN =
  /^[\s*]*(?:eslint|oxlint)-disable[^]*borso\/(?:no-vertical-scroll-container|scroll-marks-in-shared-pieces)/u;

function readStrings(attribute) {
  const strings = [];
  const collect = (node) => {
    if (node.type === 'Literal') strings.push(node.value);
  };
  if (attribute.value === null) return strings;
  collect(attribute.value);
  forEachDescendant(attribute.value, collect);
  return strings;
}

function readKinds(attribute) {
  return readStrings(attribute).filter((value) => typeof value === 'string');
}

// @FollowsBlueprint lint-rule
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: { description: 'Keep the scroll mark in atoms and molecules, with a known kind.' },
    schema: [
      {
        type: 'object',
        properties: { unconvertedApps: { type: 'array', items: { type: 'string' } } },
        additionalProperties: false,
      },
    ],
    messages: {
      markOutsidePiece:
        '`data-scrolls` is written by an atom or a molecule only. Compose ScrollList, TextViewer or ' +
        'Sheet here. See the product invariants in docs/standards/05-frontend-architecture.md.',
      unknownKind:
        '`data-scrolls` takes `list`, `text`, `field` or `short-phone`, the kinds the shared style ' +
        'sheet packages/shared/interface/marked-scrolling.css knows.',
      exception:
        'No line takes an exception to the scroll rules. Render the content with ScrollList, ' +
        'TextViewer or Sheet, or make it fit.',
    },
  },
  create(context) {
    const unconvertedApps = context.options[0]?.unconvertedApps ?? [];
    if (unconvertedApps.includes(readAppSlug(context.filename))) return {};
    return {
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          if (EXCEPTION_PATTERN.test(comment.value))
            context.report({ loc: comment.loc, messageId: 'exception' });
        }
      },
      JSXAttribute(node) {
        if (node.name.name !== MARK_ATTRIBUTE) return;
        if (!MARK_BUCKETS.has(readComponentBucket(context.filename))) {
          context.report({ node, messageId: 'markOutsidePiece' });
          return;
        }
        const kinds = readKinds(node);
        if (kinds.length === 0 || kinds.some((kind) => !SCROLL_KINDS.has(kind)))
          context.report({ node, messageId: 'unknownKind' });
      },
    };
  },
};
