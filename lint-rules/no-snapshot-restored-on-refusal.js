import { forEachDescendant } from './ast-walk.js';
import { mutationOptionsOf, propertyValue } from './mutation-options.js';

const MESSAGE =
  '`{{method}}` in `onError` puts back a state read before the refused write. `onMutate` runs at ' +
  'once while the requests of one `scope` wait their turn, so that state holds none of the writes ' +
  'sent since, and restoring it takes them off the screen. Return the undo that ' +
  '`writeOptimistically` gives from `onMutate`, and call it in `onError`. ' +
  'See docs/standards/06-data-fetching.md.';

const CACHE_WRITE_NAMES = new Set([
  'setQueryData',
  'setQueriesData',
  'writeKeepingStaleness',
  'writeEachKeepingStaleness',
]);

const FUNCTION_TYPES = new Set(['ArrowFunctionExpression', 'FunctionExpression']);

function readCalledName(node) {
  if (node.type !== 'CallExpression') return null;
  const { callee } = node;
  const name = callee.type === 'MemberExpression' && !callee.computed ? callee.property : callee;
  return name.type === 'Identifier' ? name.name : null;
}

function collectCacheWrites(scopeNode, functionsByName, visited = new Set()) {
  if (visited.has(scopeNode)) return [];
  visited.add(scopeNode);
  const writes = [];
  const record = (node) => {
    if (CACHE_WRITE_NAMES.has(readCalledName(node))) writes.push(node);
    const reference = node.type === 'CallExpression' ? node.callee : node;
    const isHelperNamed = reference !== node || node === scopeNode;
    const helper =
      isHelperNamed && reference.type === 'Identifier'
        ? functionsByName.get(reference.name)
        : undefined;
    if (helper !== undefined) writes.push(...collectCacheWrites(helper, functionsByName, visited));
  };
  record(scopeNode);
  forEachDescendant(scopeNode, record);
  return writes;
}

// @FollowsBlueprint lint-rule
// @FollowsBlueprint lint-rule-transitive-call
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: { description: 'Forbid restoring a snapshot of the cache when a write is refused.' },
    schema: [],
    messages: { snapshotRestored: MESSAGE },
  },
  create(context) {
    const functionsByName = new Map();
    const onErrorHandlers = [];
    return {
      FunctionDeclaration(node) {
        if (node.id !== null) functionsByName.set(node.id.name, node);
      },
      VariableDeclarator(node) {
        if (node.id.type === 'Identifier' && FUNCTION_TYPES.has(node.init?.type)) {
          functionsByName.set(node.id.name, node.init);
        }
      },
      CallExpression(node) {
        const onError = propertyValue(mutationOptionsOf(node), 'onError');
        if (onError !== undefined) onErrorHandlers.push(onError);
      },
      'Program:exit'() {
        const writes = onErrorHandlers.flatMap((onError) =>
          collectCacheWrites(onError, functionsByName),
        );
        for (const node of new Set(writes)) {
          context.report({
            node,
            messageId: 'snapshotRestored',
            data: { method: readCalledName(node) },
          });
        }
      },
    };
  },
};
