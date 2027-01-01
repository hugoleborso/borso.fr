import { forEachDescendant } from './ast-walk.js';
import { isSiteFile } from './site-paths.js';

const MESSAGE =
  'This is one value for every row of the list, so the send of one row holds all the others. ' +
  'Draw the row in a component of its own, which asks `useIsSending` for its row, or wrap it in ' +
  '`WaitOfRow`, given the row it draws. ' +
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
const NAME_OF_A_WAIT = /^is\w*(Pending|Sending|Saving|Leaving|Writing|Submitting)$/;
const LOCKING_ATTRIBUTES = new Set(['disabled', 'isDisabled', 'inert']);
const ONE_VALUE_LISTS = new Set(['listPresent', 'listWhen']);
const LIST_METHODS = new Set(['map', 'flatMap']);
const SEND_METHODS = new Set(['mutate', 'mutateAsync']);
const FUNCTION_TYPES = new Set(['ArrowFunctionExpression', 'FunctionExpression']);
const HANDLER_TYPES = new Set([...FUNCTION_TYPES, 'FunctionDeclaration']);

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

function isWaitOfRow({ type, openingElement }) {
  return type === 'JSXElement' && openingElement.name.name === 'WaitOfRow';
}

function listWaitNames({ children }) {
  const names = new Set();
  forEachDescendant({ children }, (node) => {
    if (
      FUNCTION_TYPES.has(node.type) &&
      node.parent.parent.openingElement?.name.name === 'WaitOfRow'
    ) {
      collectNames(node.params[0], names);
    }
  });
  return names;
}

function collectOwnWaits(element, names) {
  const row = element.openingElement.attributes.find(({ name }) => name?.name === 'row');
  if (!row || !readsAny(row.value, names)) return;
  for (const name of listWaitNames(element)) names.add(name);
}

function listRowNames(callbacks) {
  const names = new Set();
  for (const callback of callbacks.toReversed()) {
    for (const parameter of callback.params) collectNames(parameter, names);
    forEachDescendant({ body: callback.body }, (node) => {
      if (isWaitOfRow(node)) collectOwnWaits(node, names);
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
  if (node.type === 'Identifier') return NAME_OF_A_WAIT.test(node.name);
  return node.type === 'CallExpression' && node.callee.name === 'useIsSending';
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

function drawsRows(element) {
  let isList = false;
  forEachDescendant({ children: element.children }, (node) => {
    if (isRowCallback(node)) isList = true;
  });
  return isList;
}

function readFunction(node) {
  for (let current = node.parent; current; current = current.parent) {
    if (HANDLER_TYPES.has(current.type)) return current;
  }
  return null;
}

function sendsItself(handler) {
  let isSending = false;
  forEachDescendant(handler, (node) => {
    if (node.type !== 'CallExpression' || !SEND_METHODS.has(node.callee.property?.name)) return;
    if (readFunction(node) === handler) isSending = true;
  });
  return isSending;
}

function isGuardOfRows(node) {
  const handler = readFunction(node);
  if (handler === null || !sendsItself(handler)) return false;
  return handler.params.length > 0 || listRowCallbacks(node).length > 0;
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
    const valueOfWholeName = new Map();
    const attributes = [];
    const guards = [];
    const views = [];
    const carries = (expression) => carriesWait(expression, valueOfName);
    const isShared = (node) => {
      if (LOCKING_ATTRIBUTES.has(readAttributeName(node)) && drawsRows(node.parent.parent)) {
        return carries(node.value.expression);
      }
      const callbacks = listRowCallbacks(node);
      if (callbacks.length === 0) return false;
      const rowNames = listRowNames(callbacks);
      const isHolding = HOLDING_ATTRIBUTES.has(readAttributeName(node));
      return listAlternatives(node.value.expression).some(
        (part) => isSharedByRows(part, rowNames) && (isHolding || carries(part)),
      );
    };
    const isSharedView = ({ value }) => {
      const callbacks = listRowCallbacks(value);
      return (
        callbacks.length > 0 && isSharedByRows(value, listRowNames(callbacks)) && carries(value)
      );
    };
    return {
      IfStatement(node) {
        if (isGuardOfRows(node)) guards.push(node);
      },
      Property(node) {
        if (node.parent.type === 'ObjectExpression') views.push(node);
      },
      VariableDeclarator({ id, init }) {
        if (id.type === 'Identifier') valueOfWholeName.set(id.name, init);
        const names = new Set();
        collectNames(id, names);
        for (const name of names) valueOfName.set(name, init);
      },
      JSXAttribute(node) {
        if (node.value?.type === 'JSXExpressionContainer') attributes.push(node);
      },
      'Program:exit'() {
        const shared = [
          ...attributes.filter(isShared),
          ...views.filter(isSharedView),
          ...guards.filter(({ test }) => carriesWait(test, valueOfWholeName)),
        ];
        for (const node of shared) context.report({ node, messageId: 'sharedWait' });
      },
    };
  },
};
