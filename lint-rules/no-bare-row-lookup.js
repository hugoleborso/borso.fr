const MESSAGE =
  'This lookup answers `undefined` both for a row that is gone and for a list nobody read, so the ' +
  'screen cannot tell them apart. Use `findRow`, which answers the row, "unread" or "gone", or ' +
  '`findKnown` when an unknown row draws nothing, on `indexRows(list)`. ' +
  'See docs/standards/06-data-fetching.md.';

const INDEX_NAME_PATTERN = /^(bar|instrument|member|owner|session|setlist|song)sById$/;
const LIST_NAME_PATTERN = /^(bars|instruments|members|owners|sessions|setlists|songs)$/;
const FILES_THAT_SHOW_A_ROW =
  /\/(components|routes|lib)\/(?!queries\/|found-row\.utils)(?!.*\.test[.-])/;

function nameOf(node) {
  if (node.type === 'ChainExpression') return nameOf(node.expression);
  if (node.type === 'Identifier') return node.name;
  if (node.type === 'MemberExpression' && !node.computed) return node.property.name;
  return '';
}

function isWritten(node) {
  return node.parent.type === 'AssignmentExpression' && node.parent.left === node;
}

function isIdComparison(node) {
  if (node?.type !== 'ArrowFunctionExpression' || node.body.type !== 'BinaryExpression') {
    return false;
  }
  return (
    node.body.operator === '===' && [node.body.left, node.body.right].map(nameOf).includes('id')
  );
}

// @FollowsBlueprint lint-rule
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: { description: 'Refuse a lookup by id that cannot tell "not read" from "not there".' },
    schema: [],
    messages: { bareRowLookup: MESSAGE },
  },
  create(context) {
    if (!FILES_THAT_SHOW_A_ROW.test(context.filename)) return {};
    const report = (node) => context.report({ node, messageId: 'bareRowLookup' });
    return {
      MemberExpression(node) {
        if (node.computed && INDEX_NAME_PATTERN.test(nameOf(node.object)) && !isWritten(node)) {
          report(node);
        }
      },
      CallExpression(node) {
        if (node.callee.type !== 'MemberExpression') return;
        const receiver = nameOf(node.callee.object);
        const method = nameOf(node.callee);
        const isIndexRead = method === 'get' && INDEX_NAME_PATTERN.test(receiver);
        const isListSearch =
          method === 'find' &&
          LIST_NAME_PATTERN.test(receiver) &&
          isIdComparison(node.arguments[0]);
        if (isIndexRead || isListSearch) report(node);
      },
    };
  },
};
