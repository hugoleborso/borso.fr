const MESSAGE =
  'A request is read with a schema this slice exports from its `.schema.ts`, passed by its name. ' +
  'scripts/quality/check-schema-bounds.ts tries each of those with its two bounds the wrong way ' +
  'round, and sees no schema written or changed anywhere else. ' +
  'See docs/standards/04-backend-architecture.md.';

const API_FILE = /\/api\/src\/(?!__test\/|.*\.test\.ts$)/;
const SCHEMA_FILE = /\.schema\.ts$/;
const TOOL_FILE = /\.(?:controller|service)\.ts$/;
const SCHEMA_SOURCE = /^\.{1,2}\/.*\.schema$/;
const VALIDATOR_SOURCES = new Set(['@hono/zod-validator', 'hono/validator']);
const RAW_READERS = new Set(['json', 'text', 'query', 'queries', 'parseBody', 'formData']);

function findVariable(scope, name) {
  if (scope === null) return undefined;
  return scope.set.get(name) ?? findVariable(scope.upper, name);
}

function readDefinition(node, scope) {
  return node?.type === 'Identifier' ? findVariable(scope, node.name)?.defs[0] : undefined;
}

function readImportSource(definition) {
  return definition?.type === 'ImportBinding' ? definition.parent.source.value : undefined;
}

function isLoadedByTheCheck(definition, filename) {
  if (SCHEMA_SOURCE.test(readImportSource(definition))) return true;
  return SCHEMA_FILE.test(filename) && definition?.parent?.parent.type === 'ExportNamedDeclaration';
}

function hasNoField(node) {
  return (
    node?.type === 'CallExpression' &&
    node.callee.property?.name === 'object' &&
    node.arguments[0]?.properties?.length === 0
  );
}

function readName(node) {
  return node.type === 'MemberExpression' ? node.property.name : node.name;
}

function isRequest(node) {
  if (readName(node) === 'req') return true;
  return readName(node) === 'raw' && node.type === 'MemberExpression' && isRequest(node.object);
}

function isRawRead({ type, object, property }) {
  return type === 'MemberExpression' && RAW_READERS.has(property.name) && isRequest(object);
}

// @FollowsBlueprint lint-rule
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: { description: 'Read a request with a schema exported by a `.schema.ts` only.' },
    schema: [],
    messages: { schemaElsewhere: MESSAGE },
  },
  create(context) {
    if (!API_FILE.test(context.filename)) return {};
    function inspect(node, schema) {
      const definition = readDefinition(schema, context.sourceCode.getScope(node));
      if (isLoadedByTheCheck(definition, context.filename) || hasNoField(schema)) return;
      context.report({ node: schema ?? node, messageId: 'schemaElsewhere' });
    }
    return {
      CallExpression(node) {
        const source = readImportSource(
          readDefinition(node.callee, context.sourceCode.getScope(node)),
        );
        if (VALIDATOR_SOURCES.has(source)) inspect(node, node.arguments[1]);
        if (isRawRead(node.callee)) context.report({ node, messageId: 'schemaElsewhere' });
      },
      Property(node) {
        if (TOOL_FILE.test(context.filename) && node.key.name === 'inputSchema') {
          inspect(node, node.value);
        }
      },
    };
  },
};
