import { keepLaterChanges } from '@borso/shared/query-cache/later-changes';
import { MutationCache, QueryClient } from '@tanstack/react-query';
import { registrationKeys } from './queries/registration.queries';
import { isRefusedForDeletedEdition } from './refused-edition.utils';

const RETRY_COUNT = 1;

// @FollowsBlueprint machine-singleton
export const queryClient = new QueryClient({
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation, { client }) => {
      const isEditionDeleted = isRefusedForDeletedEdition(error);
      if (isEditionDeleted) {
        void client.invalidateQueries({ queryKey: registrationKeys.everyMine() });
      }
      keepLaterChanges(mutation, client);
    },
  }),
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: RETRY_COUNT,
    },
    mutations: { networkMode: 'always' },
  },
});
