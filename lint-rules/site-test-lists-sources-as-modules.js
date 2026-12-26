import { isSiteFile, toPosixPath } from './site-paths.js';

const MESSAGE =
  'A front-end test that lists its sources with `readdirSync`, with a glob that carries a ' +
  '`query`, or with a glob inside a function has none of them in its module graph, so ' +
  '`vitest --changed` skips it when one changes and CI is the first to run it. List them with ' +
  '`import.meta.glob([...])` in a module-level `const`, and read each key with `readFileSync`. ' +
  'See docs/standards/10-testing.md.';

const TEST_FILE_PATTERN = /\.test\.tsx?$/;
const isNamed = (node, name) => node.type === 'Identifier' && node.name === name;
const isQuery = ({ type, key }) =>
  type === 'Property' && (isNamed(key, 'query') || key.value === 'query');

function isGlobOutsideTheGraph(node) {
  const { callee, parent } = node;
  const isGlob = callee.type === 'MemberExpression' && isNamed(callee.property, 'glob');
  if (!isGlob || callee.object.type !== 'MetaProperty') return false;
  const hasQuery = node.arguments.some((argument) => argument.properties?.some(isQuery));
  return (
    hasQuery || parent.type !== 'VariableDeclarator' || parent.parent.parent.type !== 'Program'
  );
}

// @FollowsBlueprint lint-rule
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: { description: 'Make a front-end test list the sources it scans as modules.' },
    schema: [],
    messages: { sourcesOutsideModuleGraph: MESSAGE },
  },
  create(context) {
    const filename = toPosixPath(context.filename);
    if (!isSiteFile(filename) || !TEST_FILE_PATTERN.test(filename)) return {};
    const report = (node) => context.report({ node, messageId: 'sourcesOutsideModuleGraph' });
    return {
      ImportSpecifier(node) {
        if (isNamed(node.imported, 'readdirSync')) report(node);
      },
      MemberExpression(node) {
        if (isNamed(node.property, 'readdirSync')) report(node);
      },
      CallExpression(node) {
        if (isGlobOutsideTheGraph(node)) report(node);
      },
    };
  },
};
