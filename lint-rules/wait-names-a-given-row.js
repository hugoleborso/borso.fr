import { forEachDescendant } from './ast-walk.js';
import { isSiteFile } from './site-paths.js';

const MESSAGE =
  'This row comes from a state or a field of this component, and both can change while the send ' +
  'is leaving. The button then waits for another row, frees itself and sends twice. A form waits ' +
  'for itself, with `useSelector(form.store, (state) => state.isSubmitting)`. A list or a sheet ' +
  'hands the row it draws to a component of its own, which asks the wait. ' +
  'See docs/standards/06-data-fetching.md.';

const CHANGING_SOURCES = new Set(['useState', 'useReducer', 'useRef', 'useSelector', 'useStore']);
const FIELD_ELEMENTS = new Set(['Subscribe', 'Field', 'AppField']);

function readCalleeName({ callee }) {
  return callee.type === 'MemberExpression' ? callee.property.name : callee.name;
}

function listNodes(root) {
  const nodes = [root];
  forEachDescendant(root, (node) => nodes.push(node));
  return nodes;
}

function isReadOfFormValues(node) {
  return node.type === 'MemberExpression' && node.property.name === 'values';
}

function isChangingSource(node) {
  return node.type === 'CallExpression' && CHANGING_SOURCES.has(readCalleeName(node));
}

function isFieldParameter({ type, node }) {
  if (type !== 'Parameter') return false;
  const element = node.parent.parent;
  return (
    element?.type === 'JSXElement' && FIELD_ELEMENTS.has(element.openingElement.name.property?.name)
  );
}

function findVariable(scope, name) {
  for (let current = scope; current; current = current.upper) {
    const variable = current.set.get(name);
    if (variable) return variable;
  }
  return null;
}

// @FollowsBlueprint lint-rule
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: { description: 'Refuse a wait asked for a row that can change during the send.' },
    schema: [],
    messages: { changingRow: MESSAGE },
  },
  create(context) {
    if (!isSiteFile(context.filename) || context.filename.includes('.test.')) return {};
    const canChange = (expression, followed = new Set()) =>
      listNodes(expression).some((node) => {
        if (isChangingSource(node) || isReadOfFormValues(node)) return true;
        if (node.type !== 'Identifier') return false;
        const variable = findVariable(context.sourceCode.getScope(node), node.name);
        if (variable === null || followed.has(variable)) return false;
        followed.add(variable);
        return variable.defs.some(
          (definition) =>
            isFieldParameter(definition) ||
            (definition.node.type === 'VariableDeclarator' &&
              definition.node.init !== null &&
              canChange(definition.node.init, followed)),
        );
      });
    const check = (row) => {
      if (row && canChange(row)) context.report({ node: row, messageId: 'changingRow' });
    };
    return {
      CallExpression(node) {
        if (node.callee.name === 'useIsSending') check(node.arguments[1]);
      },
      JSXOpeningElement({ name, attributes }) {
        if (name.name !== 'WaitOfRow') return;
        check(attributes.find((attribute) => attribute.name?.name === 'row')?.value);
      },
    };
  },
};
