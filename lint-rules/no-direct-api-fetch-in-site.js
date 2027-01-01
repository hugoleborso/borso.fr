const MESSAGE =
  'Direct fetch() on a relative `/api/...` URL bypasses the Hono client and hits the ' +
  'static-site CloudFront distribution, which has no /api/* behaviour, on preview and ' +
  'production. Use the typed `api.*` client from `lib/api.ts`. ' +
  'See docs/standards/06-data-fetching.md.';

const UNCHECKED_CLIENT_MESSAGE =
  '`hc` gives every answer the type of the API of this commit and never looks at the answer. ' +
  'A phone or a page left open reads the answer of another version, so a field the type promises ' +
  'is `undefined`. Build the client with `createApiClient` from `@borso/shared/http/api-client`, ' +
  'which refuses an answer in another shape. See docs/standards/06-data-fetching.md.';

const CLIENT_MODULE = 'hono/client';
const UNCHECKED_CLIENT = 'hc';

function readsUncheckedClient(specifier) {
  if (specifier.type === 'ExportSpecifier') return specifier.local.name === UNCHECKED_CLIENT;
  if (specifier.type !== 'ImportSpecifier') return specifier.type === 'ImportNamespaceSpecifier';
  return specifier.imported.name === UNCHECKED_CLIENT;
}

const API_PREFIX = '/api/';

function readStaticUrl(node) {
  if (node.type === 'Literal' && typeof node.value === 'string') {
    return node.value;
  }
  if (node.type === 'TemplateLiteral' && node.quasis.length > 0) {
    return node.quasis[0].value.cooked;
  }
  return null;
}

// @FollowsBlueprint lint-rule
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: {
      description: 'Send every read of its own API through the client that checks the answer.',
    },
    schema: [],
    messages: { directFetch: MESSAGE, uncheckedClient: UNCHECKED_CLIENT_MESSAGE },
  },
  create(context) {
    function refuseUncheckedNames(node) {
      if (node.source?.value !== CLIENT_MODULE) return;
      if (node.importKind === 'type' || node.exportKind === 'type') return;
      for (const specifier of node.specifiers) {
        const isType = specifier.importKind === 'type' || specifier.exportKind === 'type';
        if (isType || !readsUncheckedClient(specifier)) continue;
        context.report({ node: specifier, messageId: 'uncheckedClient' });
      }
    }
    function refuseWholeModule(node) {
      if (node.source.value !== CLIENT_MODULE || node.exportKind === 'type') return;
      context.report({ node, messageId: 'uncheckedClient' });
    }
    return {
      ImportDeclaration: refuseUncheckedNames,
      ExportNamedDeclaration: refuseUncheckedNames,
      ExportAllDeclaration: refuseWholeModule,
      ImportExpression: refuseWholeModule,
      CallExpression(node) {
        const isFetchCall =
          (node.callee.type === 'Identifier' && node.callee.name === 'fetch') ||
          (node.callee.type === 'MemberExpression' &&
            node.callee.property.type === 'Identifier' &&
            node.callee.property.name === 'fetch');
        if (!isFetchCall || node.arguments.length === 0) {
          return;
        }
        const url = readStaticUrl(node.arguments[0]);
        if (url !== null && url.startsWith(API_PREFIX)) {
          context.report({ node: node.arguments[0], messageId: 'directFetch' });
        }
      },
    };
  },
};
