/** @Feature setlists */

import {
  notifyManager,
  queryOptions,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { ApiError, api, isResponseSuccessful } from '../api.client';
import { setlistKeys } from './setlists.queries';
import {
  appendOptimisticSongs,
  applyEntryPatch,
  type EntriesCache,
  insertEntryAfter,
  type MinimalSetlistEntry,
  type OptimisticSongAppend,
  placeIdAfter,
  removeEntryById,
  reorderEntriesByIds,
  settleAppendedEntries,
  settleRestoredEntry,
  toEntryPatch,
  toWritableLineup,
} from './setlists.utils';
import {
  listItemIds,
  recountSongsBefore,
  shiftBreaksAfter,
} from '../../components/organisms/setlist-breaks.core';
import {
  refetchOnceWritesSettle,
  writeKeepingStaleness,
  writeOptimistically,
} from './cache-write.queries';
import {
  fetchSetlistBreaks,
  type MoveBreaks,
  moveBreaksOptimistically,
} from './setlist-breaks.queries';

type QueryClient = ReturnType<typeof useQueryClient>;

async function writeEntries(
  queryClient: QueryClient,
  setlistId: string,
  rewrite: (cache: EntriesCache) => EntriesCache,
  moveBreaks?: MoveBreaks,
) {
  const key = setlistKeys.entriesOf(setlistId);
  await queryClient.cancelQueries({ queryKey: key });
  return notifyManager.batch(() => {
    const undoEntries = writeOptimistically<EntriesCache>(queryClient, key, (cache) =>
      cache === undefined ? cache : rewrite(cache),
    );
    const undoBreaks = moveBreaks && moveBreaksOptimistically(queryClient, setlistId, moveBreaks);
    const undo = (): void =>
      notifyManager.batch(() => {
        undoEntries();
        undoBreaks?.();
      });
    return { undo };
  });
}

const ENTRY_MUTATION_KEY = setlistKeys.entryMutation();
const ENTRY_WRITE_SCOPE = { id: 'setlist-entry-writes' } as const;

async function fetchSetlistEntries(setlistId: string) {
  const response = await api.api.setlists[':id'].entries.$get({ param: { id: setlistId } });
  if (!response.ok) throw new ApiError(response.status, `entries ${response.status}`, null);
  return response.json();
}

export function setlistEntriesQueryOptions(setlistId: string) {
  return queryOptions({
    queryKey: setlistKeys.entriesOf(setlistId),
    queryFn: () => fetchSetlistEntries(setlistId),
  });
}

export function useSetlistEntries(setlistId: string, isEnabled = true) {
  return useQuery({ ...setlistEntriesQueryOptions(setlistId), enabled: isEnabled });
}

export function useSetlistEntriesToReorder(setlistId: string) {
  return useQuery({ ...setlistEntriesQueryOptions(setlistId), refetchOnMount: 'always' });
}

export function mapEntriesOfSetlists<Mapped>(
  setlistIds: readonly string[],
  mapQuery: (options: ReturnType<typeof setlistEntriesQueryOptions>) => Mapped,
): Mapped[] {
  // eslint-disable-next-line borso/no-request-fan-out-in-site -- one read per setlist of one session; production holds at most 1 per session (measured)
  return setlistIds.map((setlistId) => mapQuery(setlistEntriesQueryOptions(setlistId)));
}

export function useEntriesOfSetlists(setlistIds: readonly string[]) {
  return useQueries({
    queries: mapEntriesOfSetlists(setlistIds, (options) => options),
    combine: (results) => ({
      entriesBySetlistId: Object.fromEntries(
        setlistIds.map((setlistId, index) => [setlistId, results[index]?.data?.entries ?? []]),
      ),
      isLoading: results.some((result) => result.isLoading),
    }),
  });
}

export interface AddSetlistEntriesVariables {
  readonly setlistId: string;
  readonly appends: readonly OptimisticSongAppend[];
}

// @FollowsBlueprint query-optimistic-insert
export function useAddSetlistEntries() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: ENTRY_WRITE_SCOPE,
    mutationKey: ENTRY_MUTATION_KEY,
    mutationFn: async (variables: AddSetlistEntriesVariables) => {
      const response = await api.api.setlists[':id'].entries.batch.$post({
        param: { id: variables.setlistId },
        json: { songIds: variables.appends.map((append) => append.songId) },
      });
      if (!isResponseSuccessful(response))
        throw new ApiError(response.status, `add ${response.status}`, null);
      return response.json();
    },
    onMutate: async (variables) =>
      await writeEntries(queryClient, variables.setlistId, (cache) =>
        appendOptimisticSongs(cache, variables.appends),
      ),
    onError: (_error, _variables, context) => context?.undo(),
    onSuccess: (data, variables) => {
      writeKeepingStaleness<EntriesCache>(
        queryClient,
        setlistKeys.entriesOf(variables.setlistId),
        (cache) =>
          cache === undefined
            ? cache
            : settleAppendedEntries(
                cache,
                variables.appends.map((append) => append.temporaryId),
                data.entries,
              ),
      );
    },
  });
}

export type SetlistEntryPatch = Parameters<
  (typeof api.api.setlists)[':id']['entries'][':entryId']['$put']
>[0]['json'];

// @FollowsBlueprint query-optimistic-mutation
export function useUpdateSetlistEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: ENTRY_WRITE_SCOPE,
    mutationKey: ENTRY_MUTATION_KEY,
    mutationFn: async (variables: { setlistId: string; entryId: string } & SetlistEntryPatch) => {
      const { setlistId, entryId, ...rest } = variables;
      const response = await api.api.setlists[':id'].entries[':entryId'].$put({
        param: { id: setlistId, entryId },
        json: rest,
      });
      if (!response.ok) throw new ApiError(response.status, `update ${response.status}`, null);
      return response.json();
    },
    onMutate: async ({ setlistId, entryId, ...patch }) =>
      await writeEntries(queryClient, setlistId, (cache) =>
        applyEntryPatch(cache, entryId, toEntryPatch(patch)),
      ),
    onError: (_error, _variables, context) => context?.undo(),
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useDeleteSetlistEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ENTRY_MUTATION_KEY,
    scope: ENTRY_WRITE_SCOPE,
    mutationFn: async (variables: {
      setlistId: string;
      entryId: string;
      precedingIds: readonly string[];
    }) => {
      const response = await api.api.setlists[':id'].entries[':entryId'].$delete({
        param: { id: variables.setlistId, entryId: variables.entryId },
      });
      if (!response.ok) throw new ApiError(response.status, `delete ${response.status}`, null);
      return response.json();
    },
    onMutate: async (variables) =>
      await writeEntries(
        queryClient,
        variables.setlistId,
        (cache) => removeEntryById(cache, variables.entryId),
        (breaks) => shiftBreaksAfter(breaks, variables.precedingIds, -1),
      ),
    onError: (_error, _variables, context) => context?.undo(),
  });
}

async function didPlaceOnServer(
  setlistId: string,
  restoredId: string,
  precedingIds: readonly string[],
): Promise<boolean> {
  const [{ entries }, { breaks }] = await Promise.all([
    fetchSetlistEntries(setlistId),
    fetchSetlistBreaks(setlistId),
  ]);
  const itemIds = listItemIds(
    entries.map((entry) => entry.id),
    breaks,
  );
  const response = await api.api.setlists[':id'].reorder.$put({
    param: { id: setlistId },
    json: { entryIds: placeIdAfter(itemIds, restoredId, precedingIds) },
  });
  return response.ok;
}

export interface RestoreSetlistEntryVariables {
  readonly setlistId: string;
  readonly entry: MinimalSetlistEntry;
  readonly precedingIds: readonly string[];
  readonly wasRemoved: Promise<boolean>;
}

// @FollowsBlueprint query-optimistic-insert
export function useRestoreSetlistEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ENTRY_MUTATION_KEY,
    scope: ENTRY_WRITE_SCOPE,
    mutationFn: async (variables: RestoreSetlistEntryVariables) => {
      const wasRemoved = await variables.wasRemoved;
      const { entry, setlistId } = variables;
      if (!wasRemoved) throw new Error('the removal to undo was refused');
      const response = await api.api.setlists[':id'].entries.$post({
        param: { id: setlistId },
        json: {
          songId: entry.songId,
          energy: entry.energy,
          keyOverride: entry.keyOverride,
          capo: entry.capo,
          notes: entry.notes,
          lineupOverride: toWritableLineup(entry.lineupOverride),
        },
      });
      if (!isResponseSuccessful(response))
        throw new ApiError(response.status, `restore ${response.status}`, null);
      const { entry: stored } = await response.json();
      const isPlaced = await didPlaceOnServer(setlistId, stored.id, variables.precedingIds).catch(
        () => false,
      );
      return { stored, isPlaced };
    },
    onMutate: async (variables) =>
      await writeEntries(
        queryClient,
        variables.setlistId,
        (cache) => insertEntryAfter(cache, variables.entry, variables.precedingIds),
        (breaks) => shiftBreaksAfter(breaks, variables.precedingIds, 1),
      ),
    onError: (_error, _variables, context) => context?.undo(),
    onSuccess: ({ stored, isPlaced }, { setlistId, entry, precedingIds }) =>
      notifyManager.batch(() => {
        writeKeepingStaleness<EntriesCache>(
          queryClient,
          setlistKeys.entriesOf(setlistId),
          (cache) =>
            cache === undefined ? cache : settleRestoredEntry(cache, entry.id, stored, isPlaced),
        );
        if (!isPlaced)
          moveBreaksOptimistically(queryClient, setlistId, (breaks) =>
            shiftBreaksAfter(breaks, precedingIds, -1),
          );
      }),
    onSettled: (_data, _error, { setlistId }) =>
      refetchOnceWritesSettle(queryClient, ENTRY_MUTATION_KEY, setlistKeys.breaksOf(setlistId)),
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useReorderSetlist() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: ENTRY_WRITE_SCOPE,
    mutationKey: ENTRY_MUTATION_KEY,
    mutationFn: async (variables: { setlistId: string; entryIds: string[] }) => {
      const response = await api.api.setlists[':id'].reorder.$put({
        param: { id: variables.setlistId },
        json: { entryIds: variables.entryIds },
      });
      if (!response.ok) throw new ApiError(response.status, `reorder ${response.status}`, null);
      return response.json();
    },
    onMutate: async (variables) =>
      await writeEntries(
        queryClient,
        variables.setlistId,
        (cache) => reorderEntriesByIds(cache, variables.entryIds),
        (breaks) => recountSongsBefore(breaks, variables.entryIds),
      ),
    onError: (_error, _variables, context) => context?.undo(),
  });
}
