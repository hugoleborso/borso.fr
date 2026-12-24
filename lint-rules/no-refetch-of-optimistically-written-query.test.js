import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll } from 'vitest';
import rule from './no-refetch-of-optimistically-written-query.js';
import { createRuleTester } from './rule-tester.js';

const MODULE_FOLDER = mkdtempSync(path.join(tmpdir(), 'no-refetch-of-optimistically-written-'));
writeFileSync(
  path.join(MODULE_FOLDER, 'today.queries.ts'),
  `export const todayKeys = {
    all: ['today'] as const,
    overview: () => [...todayKeys.all, 'overview'] as const,
  };`,
);
writeFileSync(
  path.join(MODULE_FOLDER, 'commitments.queries.ts'),
  `export const commitmentKeys = {
    all: ['commitments'] as const,
    open: () => [...commitmentKeys.all, 'open'] as const,
  };`,
);
const FILE_BESIDE_THE_MODULES = path.join(MODULE_FOLDER, 'deletions.queries.ts');

afterAll(() => {
  rmSync(MODULE_FOLDER, { recursive: true, force: true });
});

const KEYS = `
  const editionKeys = {
    all: ['editions'],
    list: () => [...editionKeys.all, 'list'],
    current: () => [...editionKeys.all, 'current'],
    detail: (slug) => [...editionKeys.all, 'detail', slug],
  };
`;

function optimisticMutation(body) {
  return `${KEYS}
  useMutation({
    mutationFn: write,
    onMutate: () => {
      const listKey = editionKeys.list();
      queryClient.setQueryData(listKey, (old) => drop(old));
      return { previous: queryClient.getQueryData(listKey) };
    },
    ${body}
  });`;
}

function mutationWritingThrough(write, refetch) {
  return `${KEYS}
  useMutation({ onMutate: () => ({ undo: ${write} }), onError: () => { ${refetch}; } });`;
}

const WAITS_IN_ON_ERROR_BEHIND_A_HELPER = `
  ${optimisticMutation('onError: () => { recover(queryClient); },')}
  function recover(queryClient) {
    refetchOnceWritesSettle(queryClient, editionKeys.all, editionKeys.list());
  }`;

const REFETCHES_A_SIBLING_KEY = optimisticMutation(`
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: editionKeys.current() });
    },`);

const REFETCHES_A_SIBLING_KEY_BEHIND_A_HELPER = `${KEYS}
  function refetchTheProjection(queryClient) {
    void queryClient.invalidateQueries({ queryKey: editionKeys.current() });
  }
  useMutation({
    mutationFn: write,
    onMutate: () => {
      queryClient.setQueryData(editionKeys.list(), (old) => drop(old));
    },
    onSettled: () => {
      refetchTheProjection(queryClient);
    },
  });`;

const PESSIMISTIC_REFETCH_OF_THE_SAME_KEY = `${KEYS}
  useMutation({
    mutationFn: create,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: editionKeys.list() });
    },
  });`;

const REFETCHES_THE_WRITTEN_KEY = optimisticMutation(`
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: editionKeys.list() });
    },`);

const REFETCHES_A_PREFIX_OF_THE_WRITTEN_KEY = optimisticMutation(`
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: editionKeys.all });
    },`);

const REFETCHES_EVERYTHING = optimisticMutation(`
    onSettled: () => {
      void queryClient.invalidateQueries();
    },`);

const REFETCHES_THE_WRITTEN_KEY_IN_ON_SUCCESS = optimisticMutation(`
    onSuccess: () => {
      void queryClient.refetchQueries({ queryKey: editionKeys.list() });
    },`);

const REFETCHES_THE_WRITTEN_KEY_BEHIND_A_HELPER = `${KEYS}
  function refetchTheListTheClientCannotPredict(queryClient) {
    void queryClient.invalidateQueries({ queryKey: editionKeys.all });
  }
  useMutation({
    mutationFn: write,
    onMutate: () => {
      queryClient.setQueryData(editionKeys.list(), (old) => drop(old));
    },
    onSettled: () => {
      refetchTheListTheClientCannotPredict(queryClient);
    },
  });`;

const REFETCHES_THE_WRITTEN_KEY_BEHIND_A_HELPER_DECLARED_BELOW = `${KEYS}
  useMutation({
    mutationFn: write,
    onMutate: () => {
      queryClient.setQueryData(editionKeys.list(), (old) => drop(old));
    },
    onSettled: () => {
      refetchLater(queryClient);
    },
  });
  const refetchLater = (queryClient) => {
    void queryClient.invalidateQueries({ queryKey: editionKeys.list() });
  };`;

const REFETCHES_A_KEY_FROM_A_FACTORY_DECLARED_ELSEWHERE = `
  import { setlistKeys } from './setlists.queries';
  useMutation({
    mutationFn: write,
    onMutate: () => {
      queryClient.setQueryData(setlistKeys.entriesOf(id), (old) => drop(old));
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: setlistKeys.list() });
    },
  });`;

const WRITES_IN_A_HELPER_THEN_REFETCHES_THE_WRITTEN_KEY = `${KEYS}
  function overlayRemoval(queryClient) {
    const listKey = editionKeys.list();
    queryClient.setQueryData(listKey, (old) => drop(old));
  }
  useMutation({
    mutationFn: write,
    onMutate: async () => await overlayRemoval(queryClient),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: editionKeys.list() });
    },
  });`;

const WRITES_IN_A_NESTED_HELPER_DECLARED_BELOW = `${KEYS}
  useMutation({
    mutationFn: write,
    onMutate: overlay,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: editionKeys.all });
    },
  });
  function overlay() {
    return overlayList(0);
  }
  function overlayList(depth) {
    if (depth > 1) return overlayList(depth - 1);
    queryClient.setQueryData(editionKeys.list(), (old) => drop(old));
  }`;

const WRITES_IN_A_HELPER_THEN_REFETCHES_A_SIBLING = `${KEYS}
  function overlayRemoval(queryClient) {
    queryClient.setQueryData(editionKeys.list(), (old) => drop(old));
  }
  useMutation({
    mutationFn: write,
    onMutate: () => overlayRemoval(queryClient),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: editionKeys.current() });
    },
  });`;

const REFETCHES_A_DISJOINT_KEY_FROM_AN_IMPORTED_FACTORY = `
  import { todayKeys } from './today.queries';
  const commitmentKeys = {
    all: ['commitments'],
    open: () => [...commitmentKeys.all, 'open'],
  };
  function overlayCommitmentRemoval(queryClient) {
    const listKey = commitmentKeys.open();
    queryClient.setQueryData(listKey, (old) => drop(old));
  }
  useMutation({
    mutationFn: write,
    onMutate: async () => await overlayCommitmentRemoval(queryClient),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: todayKeys.overview() });
    },
  });`;

const REFETCHES_A_DISJOINT_KEY_FROM_A_RENAMED_IMPORT = `
  import { commitmentKeys } from './commitments.queries';
  import { todayKeys as dayKeys } from './today.queries';
  useMutation({
    mutationFn: write,
    onMutate: () => {
      queryClient.setQueryData(commitmentKeys.open(), (old) => drop(old));
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: dayKeys.all });
    },
  });`;

const REFETCHES_AN_OVERLAPPING_KEY_FROM_AN_IMPORTED_FACTORY = `
  import { commitmentKeys } from './commitments.queries';
  import { todayKeys } from './today.queries';
  useMutation({
    mutationFn: write,
    onMutate: () => {
      queryClient.setQueryData(commitmentKeys.open(), (old) => drop(old));
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: todayKeys.overview() });
      void queryClient.invalidateQueries({ queryKey: commitmentKeys.all });
    },
  });`;

const REFETCHES_A_KEY_FROM_A_NAME_THE_MODULE_DOES_NOT_DECLARE = `
  import { commitmentKeys } from './commitments.queries';
  import { tomorrowKeys } from './today.queries';
  useMutation({
    mutationFn: write,
    onMutate: () => {
      queryClient.setQueryData(commitmentKeys.open(), (old) => drop(old));
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: tomorrowKeys.overview() });
    },
  });`;

const REFETCHES_A_DYNAMIC_SIBLING_OF_THE_WRITTEN_KEY = optimisticMutation(`
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: editionKeys.detail(variables.slug) });
    },`);

// @FollowsBlueprint test-lint-rule
createRuleTester('apps/last-loop-lepin/site/src/lib/queries/editions.ts', { jsx: false }).run(
  'no-refetch-of-optimistically-written-query',
  rule,
  {
    valid: [
      WAITS_IN_ON_ERROR_BEHIND_A_HELPER,
      mutationWritingThrough(
        'writeOptimistically(queryClient, editionKeys.list(), drop)',
        'queryClient.invalidateQueries({ queryKey: editionKeys.current() })',
      ),
      mutationWritingThrough(
        'writeOptimistically(queryClient, editionKeys.list(), drop)',
        'refetchOnceWritesSettle(queryClient, editionKeys.all, editionKeys.list())',
      ),
      REFETCHES_A_SIBLING_KEY,
      REFETCHES_A_SIBLING_KEY_BEHIND_A_HELPER,
      REFETCHES_A_DYNAMIC_SIBLING_OF_THE_WRITTEN_KEY,
      WRITES_IN_A_HELPER_THEN_REFETCHES_A_SIBLING,
      {
        code: REFETCHES_A_DISJOINT_KEY_FROM_AN_IMPORTED_FACTORY,
        filename: FILE_BESIDE_THE_MODULES,
      },
      { code: REFETCHES_A_DISJOINT_KEY_FROM_A_RENAMED_IMPORT, filename: FILE_BESIDE_THE_MODULES },
      PESSIMISTIC_REFETCH_OF_THE_SAME_KEY,
      'useMutation({ mutationFn: signUpload });',
      'useMutation(buildOptions());',
      'useQuery({ queryKey: keys.list(), queryFn: fetchList });',
    ],
    invalid: [
      {
        code: optimisticMutation(
          'onSuccess: () => { refetchOnceWritesSettle(queryClient, editionKeys.all, editionKeys.list()); },',
        ),
        errors: [{ messageId: 'refetchAfterOptimisticWrite' }],
      },
      ...[
        'writeOptimistically(queryClient, editionKeys.list(), drop)',
        'writeKeepingStaleness(queryClient, editionKeys.list(), drop)',
        'writeEachOptimistically(queryClient, editionKeys.all, drop)',
        'writeEachKeepingStaleness(queryClient, editionKeys.all, drop)',
        'writeEachOptimistically(queryClient, unknownKeys, drop)',
      ].map((write) => ({
        code: mutationWritingThrough(
          write,
          'queryClient.invalidateQueries({ queryKey: editionKeys.list() })',
        ),
        errors: [{ messageId: 'refetchAfterOptimisticWrite' }],
      })),
      { code: REFETCHES_THE_WRITTEN_KEY, errors: [{ messageId: 'refetchAfterOptimisticWrite' }] },
      {
        code: REFETCHES_A_PREFIX_OF_THE_WRITTEN_KEY,
        errors: [{ messageId: 'refetchAfterOptimisticWrite' }],
      },
      { code: REFETCHES_EVERYTHING, errors: [{ messageId: 'refetchAfterOptimisticWrite' }] },
      {
        code: REFETCHES_THE_WRITTEN_KEY_IN_ON_SUCCESS,
        errors: [{ messageId: 'refetchAfterOptimisticWrite' }],
      },
      {
        code: REFETCHES_THE_WRITTEN_KEY_BEHIND_A_HELPER,
        errors: [{ messageId: 'refetchAfterOptimisticWrite' }],
      },
      {
        code: REFETCHES_THE_WRITTEN_KEY_BEHIND_A_HELPER_DECLARED_BELOW,
        errors: [{ messageId: 'refetchAfterOptimisticWrite' }],
      },
      {
        code: REFETCHES_A_KEY_FROM_A_FACTORY_DECLARED_ELSEWHERE,
        errors: [{ messageId: 'refetchAfterOptimisticWrite' }],
      },
      {
        code: WRITES_IN_A_HELPER_THEN_REFETCHES_THE_WRITTEN_KEY,
        errors: [{ messageId: 'refetchAfterOptimisticWrite' }],
      },
      {
        code: WRITES_IN_A_NESTED_HELPER_DECLARED_BELOW,
        errors: [{ messageId: 'refetchAfterOptimisticWrite' }],
      },
      {
        code: REFETCHES_AN_OVERLAPPING_KEY_FROM_AN_IMPORTED_FACTORY,
        filename: FILE_BESIDE_THE_MODULES,
        errors: [{ messageId: 'refetchAfterOptimisticWrite', line: 11 }],
      },
      {
        code: REFETCHES_A_KEY_FROM_A_NAME_THE_MODULE_DOES_NOT_DECLARE,
        filename: FILE_BESIDE_THE_MODULES,
        errors: [{ messageId: 'refetchAfterOptimisticWrite' }],
      },
    ],
  },
);
