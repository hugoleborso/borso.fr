/** @Feature setlists */

import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  recountSongsBefore,
  selectInsertedBreakPosition,
  withdrawSongFromBreaks,
} from '../../components/organisms/setlist-breaks.core';
import { ApiError, api, isResponseSuccessful } from '../api.client';
import { setlistKeys } from './setlists.queries';
import type { EntriesCache } from './setlists.utils';
import { writeKeepingStaleness } from './cache-write.queries';
import { pickChosenId, readChosenId } from './chosen-identifier.store';
import { replaceEntityById } from './optimistic.utils';

const BREAK_MUTATION_KEY = [...setlistKeys.all, 'break-mutation'] as const;
const BREAK_WRITE_SCOPE = { id: 'setlist-entry-writes' } as const;

async function fetchSetlistBreaks(setlistId: string) {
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

type RewriteBreaks = (breaks: readonly SetlistBreak[]) => SetlistBreak[];

interface BreaksContext {
  readonly previous: BreaksCache | undefined;
}

function useOptimisticBreaks<Variables extends { readonly setlistId: string }>(
  rewrite: (queryClient: QueryClient, variables: Variables) => RewriteBreaks,
) {
  const queryClient = useQueryClient();
  return {
    scope: BREAK_WRITE_SCOPE,
    mutationKey: BREAK_MUTATION_KEY,
    onMutate: async (variables: Variables): Promise<BreaksContext> => {
      const key = setlistKeys.breaksOf(variables.setlistId);
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<BreaksCache>(key);
      if (previous !== undefined) {
        writeKeepingStaleness<BreaksCache>(queryClient, key, {
          breaks: rewrite(queryClient, variables)(previous.breaks),
        });
      }
      return { previous };
    },
    onError: (_error: Error, variables: Variables, context: BreaksContext | undefined): void => {
      if (context?.previous === undefined) return;
      writeKeepingStaleness<BreaksCache>(
        queryClient,
        setlistKeys.breaksOf(variables.setlistId),
        context.previous,
      );
    },
    onSuccess: (data: BreaksCache, variables: Variables): void => {
      if (queryClient.isMutating({ mutationKey: BREAK_MUTATION_KEY }) > 1) return;
      writeKeepingStaleness<BreaksCache>(queryClient, setlistKeys.breaksOf(variables.setlistId), {
        breaks: data.breaks,
      });
    },
  };
}

interface BreakInsertion {
  readonly setlistId: string;
  readonly afterEntryId: string;
}

function countSongsUpTo(queryClient: QueryClient, insertion: BreakInsertion): number {
  const cached = queryClient.getQueryData<EntriesCache>(setlistKeys.entriesOf(insertion.setlistId));
  const setlistEntries = cached?.entries ?? [];
  return setlistEntries.findIndex((entry) => entry.id === insertion.afterEntryId) + 1;
}

// @FollowsBlueprint query-optimistic-insert
export function useInsertSetlistBreak() {
  return useMutation({
    ...useOptimisticBreaks<BreakInsertion>((queryClient, variables) => (breaks) => {
      const songsBefore = countSongsUpTo(queryClient, variables);
      const position = selectInsertedBreakPosition(breaks, songsBefore);
      const { setlistId } = variables;
      const id = readChosenId(variables);
      return [...breaks, { id, setlistId, label: '', position, songsBefore }];
    }),
    mutationFn: async (variables: BreakInsertion) => {
      const response = await api.api.setlists[':id'].breaks.$post({
        param: { id: variables.setlistId },
        json: { afterEntryId: variables.afterEntryId, label: '', ...pickChosenId(variables) },
      });
      if (!isResponseSuccessful(response))
        throw new ApiError(response.status, `break ${response.status}`, null);
      return await response.json();
    },
  });
}

interface BreakRename {
  readonly setlistId: string;
  readonly breakId: string;
  readonly label: string;
}

// @FollowsBlueprint query-optimistic-mutation
export function useRenameSetlistBreak() {
  return useMutation({
    ...useOptimisticBreaks<BreakRename>(
      (_queryClient, { breakId, label }) =>
        (breaks) =>
          replaceEntityById(breaks, breakId, (setlistBreak) => ({ ...setlistBreak, label })),
    ),
    mutationFn: async (variables: BreakRename) => {
      const response = await api.api.setlists[':id'].breaks[':breakId'].$put({
        param: { id: variables.setlistId, breakId: variables.breakId },
        json: { label: variables.label },
      });
      if (!response.ok) throw new ApiError(response.status, `rename ${response.status}`, null);
      return await response.json();
    },
  });
}

interface BreakDeletion {
  readonly setlistId: string;
  readonly breakId: string;
}

// @FollowsBlueprint query-optimistic-mutation
export function useDeleteSetlistBreak() {
  return useMutation({
    ...useOptimisticBreaks<BreakDeletion>(
      (_queryClient, { breakId }) =>
        (breaks) =>
          breaks.filter((setlistBreak) => setlistBreak.id !== breakId),
    ),
    mutationFn: async (variables: BreakDeletion) => {
      const response = await api.api.setlists[':id'].breaks[':breakId'].$delete({
        param: { id: variables.setlistId, breakId: variables.breakId },
      });
      if (!response.ok) throw new ApiError(response.status, `delete ${response.status}`, null);
      return await response.json();
    },
  });
}

type FailureHandler = (error: unknown) => void;

export interface BreaksFollowingEntries {
  readonly followReorder: (
    setlistId: string,
    orderedIds: readonly string[],
    onFailure: FailureHandler,
  ) => FailureHandler;
  readonly withdrawSong: (
    setlistId: string,
    songIndex: number,
    onFailure: FailureHandler,
  ) => FailureHandler;
}

export function useBreaksFollowingEntries(): BreaksFollowingEntries {
  const queryClient = useQueryClient();
  const rewrite = (
    setlistId: string,
    move: (breaks: readonly SetlistBreak[]) => SetlistBreak[],
    onFailure: FailureHandler,
  ): FailureHandler => {
    const key = setlistKeys.breaksOf(setlistId);
    const previous = queryClient.getQueryData<BreaksCache>(key);
    if (previous === undefined) return onFailure;
    writeKeepingStaleness<BreaksCache>(queryClient, key, { breaks: move(previous.breaks) });
    return (error) => {
      writeKeepingStaleness<BreaksCache>(queryClient, key, previous);
      onFailure(error);
    };
  };
  return {
    followReorder: (setlistId, orderedIds, onFailure) =>
      rewrite(setlistId, (breaks) => recountSongsBefore(breaks, orderedIds), onFailure),
    withdrawSong: (setlistId, songIndex, onFailure) =>
      rewrite(setlistId, (breaks) => withdrawSongFromBreaks(breaks, songIndex), onFailure),
  };
}
