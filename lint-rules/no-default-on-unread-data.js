import { forEachDescendant } from './ast-walk.js';

const MESSAGE =
  '`{{read}}` may never have been read, and nothing in this file asks. This default then ' +
  'states an empty list, a zero or a "none" that nobody read. Draw it only once it is read, or pass ' +
  'the missing value on and let the reader of it handle `undefined`. ' +
  'See docs/standards/06-data-fetching.md.';

const HOOK_NAME_PATTERN = /^use[A-Z]/;
const COMPARISONS = new Set(['===', '!==']);
const FILES_THAT_SHOW_A_READ = /\/(components\/organisms|routes|lib)\/(?!queries\/)/;

function unwrapChain(node) {
  return node.type === 'ChainExpression' ? node.expression : node;
}

function isHookCall(node) {
  return (
    node?.type === 'CallExpression' &&
    node.callee.type === 'Identifier' &&
    HOOK_NAME_PATTERN.test(node.callee.name)
  );
}

function readDataOwner(node) {
  const member = unwrapChain(node);
  const isDataMember =
    member.type === 'MemberExpression' && !member.computed && member.property.name === 'data';
  return isDataMember ? member.object : null;
}

function listDataOwners(node) {
  const owners = [readDataOwner(node)];
  forEachDescendant(node, (child) => owners.push(readDataOwner(child)));
  return owners.filter((owner) => owner !== null);
}

function isMissingValue(node) {
  return (
    (node.type === 'Literal' && (node.value === null || node.value === '')) ||
    (node.type === 'Identifier' && node.name === 'undefined')
  );
}

function isNameOnly(identifier) {
  const { parent } = identifier;
  const isPropertyName = parent.type === 'MemberExpression' && !parent.computed;
  const isKey = parent.type === 'Property' && !parent.shorthand;
  return (isPropertyName && parent.property === identifier) || (isKey && parent.key === identifier);
}

function isAskedAbout(identifier) {
  const { parent } = identifier;
  if (isNameOnly(identifier)) return false;
  if (parent.type !== 'MemberExpression' || parent.object !== identifier) return true;
  if (parent.property.name !== 'data') return true;
  return parent.parent.type === 'BinaryExpression' && COMPARISONS.has(parent.parent.operator);
}

// @FollowsBlueprint lint-rule
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: { description: 'Refuse a default that hides a read nobody checked.' },
    schema: [],
    messages: { defaultOnUnreadData: MESSAGE },
  },
  create(context) {
    if (!FILES_THAT_SHOW_A_READ.test(context.filename)) return {};
    const reads = new Set();
    const asked = new Set();
    const defaults = [];
    return {
      VariableDeclarator(node) {
        if (node.id.type === 'Identifier' && isHookCall(node.init)) reads.add(node.id.name);
      },
      Identifier(node) {
        const isDeclaration = node.parent.type === 'VariableDeclarator' && node.parent.id === node;
        if (!isDeclaration && isAskedAbout(node)) asked.add(node.name);
      },
      LogicalExpression(node) {
        if (node.operator !== '??' || isMissingValue(node.right)) return;
        for (const owner of listDataOwners(node.left)) defaults.push({ node, owner });
      },
      'Program:exit'() {
        for (const { node, owner } of defaults) {
          const isUncheckedRead =
            isHookCall(owner) ||
            (owner.type === 'Identifier' && reads.has(owner.name) && !asked.has(owner.name));
          if (!isUncheckedRead) continue;
          const read = context.sourceCode.getText(owner);
          context.report({ node, messageId: 'defaultOnUnreadData', data: { read } });
        }
      },
    };
  },
};
