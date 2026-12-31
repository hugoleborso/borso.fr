import { forEachDescendant } from './ast-walk.js';
import { isSiteFile } from './site-paths.js';

const MESSAGE =
  'This is one value for every row of the list, so the send of one row holds all the others. ' +
  'Ask the row for its own wait: `isPendingFor({ slug: row.slug })`. ' +
  'See docs/standards/06-data-fetching.md.';

const HOLDING_ATTRIBUTES = new Set([
  'disabled',
  'isDisabled',
  'aria-disabled',
  'inert',
  'isBusy',
  'aria-busy',
  'isPending',
]);
const ONE_VALUE_LISTS = new Set(['listPresent', 'listWhen']);
const LIST_METHODS = new Set(['map', 'flatMap']);
const FUNCTION_TYPES = new Set(['ArrowFunctionExpression', 'FunctionExpression']);

function readAttributeName({ name }) {
  return name.type === 'JSXNamespacedName' ? null : name.name;
}

function isRowCallback(node) {
  return (
    FUNCTION_TYPES.has(node.type) &&
    node.parent.type === 'CallExpression' &&
    node.parent.arguments[0] === node &&
    LIST_METHODS.has(node.parent.callee.property?.name) &&
    !ONE_VALUE_LISTS.has(node.parent.callee.object.callee?.name)
  );
}

function listRowCallbacks(node) {
  const callbacks = [];
  for (let current = node.parent; current; current = current.parent) {
    if (isRowCallback(current)) callbacks.push(current);
  }
  return callbacks;
}

function collectNames(pattern, names) {
  if (!pattern) return;
  if (pattern.type === 'Identifier') names.add(pattern.name);
  collectNames(pattern.left, names);
  collectNames(pattern.argument, names);
  collectNames(pattern.type === 'Property' ? pattern.value : null, names);
  for (const part of [...(pattern.properties ?? []), ...(pattern.elements ?? [])]) {
    collectNames(part, names);
  }
}

function listReadNames(expression) {
  const names = [];
  const read = (node) => {
    if (node.type !== 'Identifier') return;
    const { parent } = node;
    const isLabel =
      (parent.type === 'MemberExpression' && parent.property === node && !parent.computed) ||
      (parent.type === 'Property' && parent.key === node && !parent.shorthand);
    if (!isLabel) names.push(node.name);
  };
  read(expression);
  forEachDescendant(expression, read);
  return names;
}

function readsAny(expression, names) {
  return listReadNames(expression).some((name) => names.has(name));
}

function listRowNames(callbacks) {
  const names = new Set();
  for (const callback of callbacks.toReversed()) {
    for (const parameter of callback.params) collectNames(parameter, names);
    forEachDescendant(callback.body, (node) => {
      if (node.type !== 'VariableDeclarator' || !node.init) return;
      if (readsAny(node.init, names)) collectNames(node.id, names);
    });
  }
  return names;
}

function listAlternatives(expression) {
  if (expression.type !== 'LogicalExpression' || expression.operator === '&&') return [expression];
  return [...listAlternatives(expression.left), ...listAlternatives(expression.right)];
}

function isSharedByRows(expression, rowNames) {
  return listReadNames(expression).length > 0 && !readsAny(expression, rowNames);
}

function isWaitRead(node) {
  if (node.type === 'Identifier') return node.name === 'isPending';
  return node.type === 'CallExpression' && node.callee.property?.name === 'isPendingFor';
}

function carriesWait(expression, valueOfName, followed = new Set()) {
  if (FUNCTION_TYPES.has(expression.type)) return false;
  const nodes = [expression];
  forEachDescendant(expression, (node) => nodes.push(node));
  if (nodes.some(isWaitRead)) return true;
  return listReadNames(expression).some((name) => {
    const value = valueOfName.get(name);
    if (!value || followed.has(name)) return false;
    return carriesWait(value, valueOfName, followed.add(name));
  });
}

// @FollowsBlueprint lint-rule
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: { description: 'Refuse a row held by a value that is the same for the whole list.' },
    schema: [],
    messages: { sharedWait: MESSAGE },
  },
  create(context) {
    if (!isSiteFile(context.filename) || context.filename.includes('.test.')) return {};
    const valueOfName = new Map();
    const attributes = [];
    const isShared = (node) => {
      const callbacks = listRowCallbacks(node);
      if (callbacks.length === 0) return false;
      const rowNames = listRowNames(callbacks);
      const isHolding = HOLDING_ATTRIBUTES.has(readAttributeName(node));
      return listAlternatives(node.value.expression).some(
        (part) => isSharedByRows(part, rowNames) && (isHolding || carriesWait(part, valueOfName)),
      );
    };
    return {
      VariableDeclarator({ id, init }) {
        const names = new Set();
        collectNames(id, names);
        for (const name of names) valueOfName.set(name, init);
      },
      JSXAttribute(node) {
        if (node.value?.type === 'JSXExpressionContainer') attributes.push(node);
      },
      'Program:exit'() {
        for (const node of attributes.filter(isShared)) {
          context.report({ node, messageId: 'sharedWait' });
        }
      },
    };
  },
};
