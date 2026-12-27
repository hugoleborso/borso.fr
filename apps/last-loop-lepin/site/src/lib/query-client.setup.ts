import { keepLaterChanges } from '@borso/shared/query-cache/later-changes';
import { MutationCache, QueryClient } from '@tanstack/react-query';

const RETRY_COUNT = 1;

// @FollowsBlueprint machine-singleton
export const queryClient = new QueryClient({
  mutationCache: new MutationCache({
    onError: (_error, _variables, _context, mutation, { client }) =>
      keepLaterChanges(mutation, client),
  }),
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: RETRY_COUNT,
    },
    mutations: { networkMode: 'always' },
  },
});
