const MESSAGE =
  'This check reads only what the caller sent, so a request can reach it and gets a 500. ' +
  "A Zod object checks each field alone: write the rule in the slice's `.schema.ts`, with " +
  '`.refine(rule, { path })`, and `zValidator` answers 400 with the field. ' +
  'See docs/standards/04-backend-architecture.md.';

const CHECKED_FILE = /\/api\/src\/(?!__test\/).*\.(?:service|core|utils|controller)\.ts$/;
const OWN_FAILURE_NAME = /^(?:Aggregate|Range|Reference|Syntax|Type|URI|Eval)?Error$/;
const ORIGINS = { caller: 'caller', elsewhere: 'elsewhere', nowhere: 'nowhere' };

function listChildren(node) {
  return Object.entries(node)
    .filter(([key]) => key !== 'parent' && key !== 'typeAnnotation')
    .flatMap(([, value]) => value)
    .filter((value) => typeof value?.type === 'string');
}

function listReadParts(node) {
  if (node.type === 'MemberExpression' && !node.computed) return [node.object];
  if (node.type === 'Property' && !node.computed) return [node.value];
  return listChildren(node);
}

function combineOrigins(origins) {
  if (origins.includes(ORIGINS.elsewhere)) return ORIGINS.elsewhere;
  return origins.includes(ORIGINS.caller) ? ORIGINS.caller : ORIGINS.nowhere;
}

function isCallback(node) {
  return node.parent.type === 'CallExpression' && node.parent.arguments.includes(node);
}

function findVariable(scope, name) {
  if (scope === null) return undefined;
  return scope.set.get(name) ?? findVariable(scope.upper, name);
}

function readVariableOrigin(variable, seen) {
  const definition = variable?.defs[0];
  if (definition === undefined || seen.has(variable)) return ORIGINS.nowhere;
  if (definition.type === 'Parameter') {
    return isCallback(definition.node) ? ORIGINS.elsewhere : ORIGINS.caller;
  }
  if (definition.type !== 'Variable') {
    return definition.type === 'CatchClause' ? ORIGINS.elsewhere : ORIGINS.nowhere;
  }
  if (variable.scope.type === 'module') return ORIGINS.nowhere;
  const loop = definition.parent.parent;
  const init = loop.type === 'ForOfStatement' ? loop.right : definition.node.init;
  if (definition.parent.kind !== 'const' || init == null) return ORIGINS.elsewhere;
  const origin = readOrigin(init, variable.scope, new Set([...seen, variable]));
  return origin === ORIGINS.caller ? origin : ORIGINS.elsewhere;
}

function readOrigin(node, scope, seen = new Set()) {
  if (node.type === 'AwaitExpression') return ORIGINS.elsewhere;
  if (node.type === 'Identifier') return readVariableOrigin(findVariable(scope, node.name), seen);
  return combineOrigins(listReadParts(node).map((part) => readOrigin(part, scope, seen)));
}

function isLeaving(statement) {
  const last = statement.type === 'BlockStatement' ? statement.body.at(-1) : statement;
  return last?.type === 'ReturnStatement' || last?.type === 'ContinueStatement';
}

function findGuardBefore(node) {
  const { body } = node.parent;
  if (!Array.isArray(body)) return undefined;
  return body
    .slice(0, body.indexOf(node))
    .findLast(({ type, consequent }) => type === 'IfStatement' && isLeaving(consequent))?.test;
}

function findGuard(node) {
  const { parent } = node;
  if (parent === null || /Function|Program|CatchClause/.test(parent.type)) return null;
  if (parent.type === 'IfStatement' && parent.test !== node) return parent.test;
  if (parent.type === 'SwitchStatement') return parent.discriminant;
  return findGuardBefore(node) ?? findGuard(parent);
}

// @FollowsBlueprint lint-rule
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: { description: 'Refuse a check of what the caller sent that fails as our own error.' },
    schema: [],
    messages: { callerValue: MESSAGE },
  },
  create(context) {
    if (!CHECKED_FILE.test(context.filename)) return {};
    function inspect(node, check) {
      if (check == null) return;
      if (readOrigin(check, context.sourceCode.getScope(node)) !== ORIGINS.caller) return;
      context.report({ node, messageId: 'callerValue' });
    }
    return {
      ThrowStatement(node) {
        const { callee } = node.argument;
        if (callee?.type === 'Identifier' && OWN_FAILURE_NAME.test(callee.name)) {
          inspect(node, findGuard(node));
        }
      },
      CallExpression(node) {
        const { callee } = node;
        const asserted = callee.type === 'MemberExpression' ? callee.object : callee;
        if (asserted.type === 'Identifier' && asserted.name === 'assert') {
          inspect(node, node.arguments[0]);
        }
      },
    };
  },
};
