import { forEachDescendant } from './ast-walk.js';
import { isSiteFile } from './site-paths.js';

const MESSAGE =
  'This state is filled when a send leaves and emptied when its answer comes back, so it holds one ' +
  'send, and a second row pressed meanwhile erases the first. The mutation already knows every ' +
  'send in flight: read `useIsSending(sends, { slug })` in the row. See docs/standards/06-data-fetching.md.';

const SCREEN_FILE = /(?<!\.test)\.tsx$|\.hook\.ts$/;
const ANSWER_METHODS = new Set(['then', 'catch', 'finally']);
const ANSWER_PROPERTIES = new Set(['onSuccess', 'onError', 'onSettled']);
const FUNCTION_TYPES = new Set([
  'ArrowFunctionExpression',
  'FunctionExpression',
  'FunctionDeclaration',
]);

function isEmpty(value) {
  if (value === undefined) return true;
  if (value.type === 'Identifier') return value.name === 'undefined';
  return value.type === 'Literal' && !value.value;
}

function isFilled(value) {
  if (isEmpty(value)) return false;
  return (
    value.type !== 'ConditionalExpression' ||
    !(isEmpty(value.consequent) || isEmpty(value.alternate))
  );
}

function readPath(node) {
  if (node.type === 'Identifier') return node.name;
  if (node.type !== 'MemberExpression' || node.computed) return null;
  const owner = readPath(node.object);
  return owner === null ? null : `${owner}.${node.property.name}`;
}

function isAnswerCallback(node) {
  const { parent } = node;
  if (parent.type === 'Property') return ANSWER_PROPERTIES.has(parent.key.name);
  return (
    parent.type === 'CallExpression' &&
    parent.arguments.includes(node) &&
    ANSWER_METHODS.has(parent.callee.property?.name)
  );
}

function runsWithin(node, handler) {
  for (let current = node.parent; current !== handler; current = current.parent) {
    if (FUNCTION_TYPES.has(current.type) && !isAnswerCallback(current)) return false;
  }
  return true;
}

function listWithin(handler, type) {
  const nodes = [];
  forEachDescendant(handler, (node) => {
    if (node.type === type && runsWithin(node, handler)) nodes.push(node);
  });
  return nodes;
}

function isInAnswerCallback(node, handler) {
  for (let current = node; current !== handler; current = current.parent) {
    if (FUNCTION_TYPES.has(current.type)) return true;
  }
  return false;
}

function listOwnWrites(handler) {
  const answers = listWithin(handler, 'AwaitExpression').map(({ range }) => range[1]);
  const firstAnswer = Math.min(...answers);
  const isAfter = (node) => node.range[0] >= firstAnswer || isInAnswerCallback(node, handler);
  return [
    ...listWithin(handler, 'CallExpression').map((node) => ({
      node,
      name: readPath(node.callee),
      value: node.arguments[0],
      isAfter: isAfter(node),
    })),
    ...listWithin(handler, 'AssignmentExpression').map((node) => ({
      node,
      name: readPath(node.left),
      value: node.right,
      isAfter: isAfter(node),
    })),
  ];
}

function listWrites(handler, functionByName) {
  return listOwnWrites(handler).flatMap((write) => {
    const helper = functionByName.get(write.name);
    if (helper === undefined || helper === handler) return [write];
    return listOwnWrites(helper).map((inner) => ({
      ...inner,
      isAfter: write.isAfter || inner.isAfter,
    }));
  });
}

// @FollowsBlueprint lint-rule
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: { description: 'Refuse a state that remembers the send in flight.' },
    schema: [],
    messages: { handKeptWait: MESSAGE },
  },
  create(context) {
    if (!isSiteFile(context.filename) || !SCREEN_FILE.test(context.filename)) return {};
    const functionByName = new Map();
    const functions = [];
    return {
      VariableDeclarator({ id, init }) {
        if (FUNCTION_TYPES.has(init?.type)) functionByName.set(id.name, init);
      },
      ':function'(node) {
        functions.push(node);
        if (node.id) functionByName.set(node.id.name, node);
      },
      'Program:exit'() {
        const waits = new Set();
        for (const handler of functions) {
          const writes = listWrites(handler, functionByName).filter(({ name }) => name !== null);
          const emptied = new Set(
            writes
              .filter(({ isAfter, value }) => isAfter && isEmpty(value))
              .map(({ name }) => name),
          );
          for (const { node, name, value, isAfter } of writes) {
            if (!isAfter && isFilled(value) && emptied.has(name)) waits.add(node);
          }
        }
        for (const node of waits) context.report({ node, messageId: 'handKeptWait' });
      },
    };
  },
};
