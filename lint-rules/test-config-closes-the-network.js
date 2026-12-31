const BUILDERS = [
  { file: /(?:^|\/)vitest[^/]*\.config\.[cm]?[jt]s$/u, builder: 'defineTestConfig' },
  { file: /(?:^|\/)stryker[^/]*\.conf(?:ig)?\.[cm]?js$/u, builder: 'defineStrykerConfig' },
];
const OPEN_BUILDERS = new Set(['defineConfig', 'defineProject']);

const MESSAGE =
  'The tests this file starts reach the internet, so a mutant or a forgotten stand-in calls ' +
  'production. Export `defineTestConfig({ … })`, from `@borso/shared/build/closed-network`, for ' +
  'Vitest, or `defineStrykerConfig({ … })`, from `stryker.shared.js`, for Stryker. See ' +
  'docs/standards/10-testing.md.';

// @FollowsBlueprint lint-rule
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: { description: 'Require every test configuration to close the network of its tests.' },
    schema: [],
    messages: { open: MESSAGE },
  },
  create(context) {
    const filename = context.filename.replaceAll('\\', '/');
    const expected = BUILDERS.find(({ file }) => file.test(filename));
    return {
      ImportDeclaration({ source, specifiers }) {
        if (source.value !== 'vitest/config') return;
        for (const specifier of specifiers) {
          if (OPEN_BUILDERS.has(specifier.imported?.name)) {
            context.report({ node: specifier, messageId: 'open' });
          }
        }
      },
      ExportDefaultDeclaration(node) {
        if (expected === undefined || node.declaration.callee?.name === expected.builder) return;
        context.report({ node, messageId: 'open' });
      },
    };
  },
};
