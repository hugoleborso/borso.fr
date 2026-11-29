import { isSiteFile, toPosixPath } from './site-paths.js';

const MESSAGE =
  '`{{name}}` belongs in `@borso/shared/persistence/browser/browser-storage`. Import ' +
  '`deviceStorage` or `tabStorage` from there and parse what it returns with ' +
  '`@borso/shared/persistence/browser/stored-value`, so a refused storage answers null ' +
  'and one outdated entry cannot empty a whole list. See docs/standards/06-data-fetching.md.';

const STORAGE_GLOBALS = new Set(['localStorage', 'sessionStorage']);
const GLOBAL_OBJECTS = new Set(['window', 'globalThis', 'self']);
const TEST_FILE_PATTERN = /\.(test|test-utils)\.[jt]sx?$|(^|\/)test-setup\.ts$/;

function isExempt(filename) {
  return !isSiteFile(filename) || TEST_FILE_PATTERN.test(filename);
}

function isGlobalObject(node) {
  return node.type === 'Identifier' && GLOBAL_OBJECTS.has(node.name);
}

function isStorageReference(node) {
  const parent = node.parent;
  if (parent.type === 'MemberExpression' && parent.property === node && !parent.computed) {
    return isGlobalObject(parent.object);
  }
  if (parent.type === 'Property' && parent.key === node && parent.value !== node) return false;
  return !parent.type.startsWith('TS');
}

// @FollowsBlueprint lint-rule
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: { description: 'Keep every browser storage call inside the browser storage adapter.' },
    schema: [],
    messages: { browserStorageOutsideAdapter: MESSAGE },
  },
  create(context) {
    if (isExempt(toPosixPath(context.filename))) return {};
    return {
      Identifier(node) {
        if (!STORAGE_GLOBALS.has(node.name) || !isStorageReference(node)) return;
        context.report({
          node,
          messageId: 'browserStorageOutsideAdapter',
          data: { name: node.name },
        });
      },
    };
  },
};
