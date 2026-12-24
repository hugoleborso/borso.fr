import rule from './no-snapshot-restored-on-refusal.js';
import { createRuleTester } from './rule-tester.js';

const UNDO_CALLED = `
  const undo = () => { queryClient.setQueryData(keys.count(), (count) => count + 1); };
  useMutation({
    onMutate: () => ({ undo: writeOptimistically(queryClient, keys.list(), removeRow) }),
    onSuccess: (data) => {
      writeKeepingStaleness(queryClient, keys.list(), data);
    },
    onError: (_error, _variables, context) => {
      context?.undo();
    },
  });`;

const HELPER_THAT_ONLY_UNDOES = `
  function recover(queryClient, context) {
    context?.undo();
    void queryClient.invalidateQueries({ queryKey: keys.list() });
  }
  function settle(queryClient, data) { queryClient.setQueryData(keys.list(), data); }
  useMutation({
    onSuccess: (data) => settle(queryClient, data),
    onError: (_error, _variables, context) => recover(queryClient, context),
  });`;

function buildRestoring(call) {
  return `
    useMutation({
      onError: (_error, _variables, context) => {
        if (context?.previous !== undefined) ${call};
      },
    });`;
}

const HELPER_THAT_RESTORES = `
  useMutation({ onError: (_error, _variables, context) => recover(queryClient, context) });
  useMutation({ onError: (_error, _variables, context) => recover(queryClient, context) });
  function recover(queryClient, context) {
    restoreList(queryClient, context);
    if (context.isRetried) recover(queryClient, context);
  }
  const restoreList = (queryClient, context) => {
    queryClient.setQueryData(keys.list(), context.previous);
  };`;

// @FollowsBlueprint test-lint-rule
createRuleTester('apps/pragma/site/src/lib/queries/tasks.queries.ts', { jsx: false }).run(
  'no-snapshot-restored-on-refusal',
  rule,
  {
    valid: [
      UNDO_CALLED,
      HELPER_THAT_ONLY_UNDOES,
      'useMutation({ mutationFn: save });',
      'useMutation(buildOptions());',
      'useMutation();',
      'subscribe({ onError: () => queryClient.setQueryData(keys.list(), previous) });',
      'export default function () {}',
    ],
    invalid: [
      ...[
        'queryClient.setQueryData(keys.list(), context.previous)',
        'queryClient.setQueriesData({ queryKey: keys.all }, context.previous)',
        'writeKeepingStaleness(queryClient, keys.list(), context.previous)',
        'writeEachKeepingStaleness(queryClient, keys.all, () => context.previous)',
      ].map((call) => ({
        code: buildRestoring(call),
        errors: [{ messageId: 'snapshotRestored' }],
      })),
      {
        code: `ReactQuery.useMutation({
          onError() { queryClient.setQueryData(keys.list(), previous); },
        });`,
        errors: [{ messageId: 'snapshotRestored' }],
      },
      {
        code: `const restore = () => { queryClient.setQueryData(keys.list(), previous); };
          useMutation({ onError: restore });`,
        errors: [{ messageId: 'snapshotRestored' }],
      },
      { code: HELPER_THAT_RESTORES, errors: [{ messageId: 'snapshotRestored' }] },
    ],
  },
);
