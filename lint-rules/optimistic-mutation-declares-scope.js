import { mutationOptionsOf, propertyValue } from './mutation-options.js';

const MESSAGE =
  'This mutation writes the cache optimistically in `onMutate` but declares no `scope`, so two ' +
  'quick calls send two requests at once and the server may commit them in the other order. ' +
  'The client never refetches the key it wrote, so it keeps showing the order it sent while the ' +
  'server keeps the older one, and the next visit shows the user their change undone. Give the ' +
  'mutation a `scope: { id }` shared by every mutation that writes the same records, so TanStack ' +
  'Query sends each request only after the previous answer. `onMutate` still runs at once. ' +
  'See docs/standards/06-data-fetching.md.';

// @FollowsBlueprint lint-rule
/** @type {import('eslint').Rule.RuleModule} */
export default {
  meta: {
    type: 'problem',
    docs: {
      description: 'Require a `scope` on every mutation that writes the cache in `onMutate`.',
    },
    schema: [],
    messages: { optimisticMutationWithoutScope: MESSAGE },
  },
  create(context) {
    return {
      CallExpression(node) {
        const options = mutationOptionsOf(node);
        if (propertyValue(options, 'onMutate') === undefined) return;
        if (propertyValue(options, 'scope') !== undefined) return;
        context.report({ node: options, messageId: 'optimisticMutationWithoutScope' });
      },
    };
  },
};
