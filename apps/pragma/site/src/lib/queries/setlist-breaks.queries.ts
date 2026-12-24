/** @Feature setlists */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, api, isResponseSuccessful } from '../api.client';
import { setlistKeys } from './setlists.queries';
import {
  refetchOnceWritesSettle,
  writeKeepingStaleness,
  writeOptimistically,
} from './cache-write.queries';

const BREAK_WRITE_SCOPE = { id: 'setlist-entry-writes' } as const;

export async function fetchSetlistBreaks(setlistId: string) {
  const response = await api.api.setlists[':id'].breaks.$get({ param: { id: setlistId } });
  if (!response.ok) throw new ApiError(response.status, `breaks ${response.status}`, null);
  return response.json();
}

type BreaksCache = Awaited<ReturnType<typeof fetchSetlistBreaks>>;

export type SetlistBreak = BreaksCache['breaks'][number];

// @FollowsBlueprint query-module
export function useSetlistBreaks(setlistId: string) {
  return useQuery({
    queryKey: setlistKeys.breaksOf(setlistId),
    queryFn: () => fetchSetlistBreaks(setlistId),
  });
}

type BreakRoutes = (typeof api.api.setlists)[':id']['breaks'];
type BreakResponse = Awaited<
  ReturnType<BreakRoutes['$post'] | BreakRoutes[':breakId']['$put' | '$delete']>
>;

function useBreakWrite<TVariables extends { readonly setlistId: string }>(
  send: (variables: TVariables) => Promise<BreakResponse>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    scope: BREAK_WRITE_SCOPE,
    mutationKey: setlistKeys.entryMutation(),
    mutationFn: async (variables: TVariables): Promise<BreaksCache> => {
      const response = await send(variables);
      if (!isResponseSuccessful(response))
        throw new ApiError(response.status, `break ${response.status}`, null);
      return await response.json();
    },
    onSuccess: ({ breaks }, { setlistId }) =>
      writeKeepingStaleness<BreaksCache>(queryClient, setlistKeys.breaksOf(setlistId), { breaks }),
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useInsertSetlistBreak() {
  return useBreakWrite((variables: { setlistId: string; afterEntryId: string }) =>
    api.api.setlists[':id'].breaks.$post({
      param: { id: variables.setlistId },
      json: { afterEntryId: variables.afterEntryId, label: '' },
    }),
  );
}

// @FollowsBlueprint query-pessimistic-mutation
export function useRenameSetlistBreak() {
  return useBreakWrite((variables: { setlistId: string; breakId: string; label: string }) =>
    api.api.setlists[':id'].breaks[':breakId'].$put({
      param: { id: variables.setlistId, breakId: variables.breakId },
      json: { label: variables.label },
    }),
  );
}

// @FollowsBlueprint query-pessimistic-mutation
export function useDeleteSetlistBreak() {
  return useBreakWrite((variables: { setlistId: string; breakId: string }) =>
    api.api.setlists[':id'].breaks[':breakId'].$delete({
      param: { id: variables.setlistId, breakId: variables.breakId },
    }),
  );
}

type QueryClient = ReturnType<typeof useQueryClient>;

export type MoveBreaks = (breaks: readonly SetlistBreak[]) => SetlistBreak[];

export function moveBreaksOptimistically(
  queryClient: QueryClient,
  setlistId: string,
  move: MoveBreaks,
): () => void {
  const key = setlistKeys.breaksOf(setlistId);
  const readAgain = (): void =>
    refetchOnceWritesSettle(queryClient, setlistKeys.entryMutation(), key);
  const isReadInterrupted = queryClient.isFetching({ queryKey: key }) > 0;
  if (isReadInterrupted) {
    void queryClient.cancelQueries({ queryKey: key });
    readAgain();
  }
  const undo = writeOptimistically<BreaksCache>(queryClient, key, (old) =>
    old === undefined ? old : { breaks: move(old.breaks) },
  );
  return () => {
    undo();
    readAgain();
  };
}
