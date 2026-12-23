/** @Feature sessions */

import { type QueryClient, useMutation, useQueryClient } from '@tanstack/react-query';
import type { PracticeSongsSavePlan } from '../../routes/sessions/practice-songs.core';
import { ApiError, api } from '../api.client';
import { sendInOrder } from '../outbox-saving.setup';
import { writeKeepingStaleness } from './cache-write.queries';
import { readChosenId } from './chosen-identifier.store';
import { setlistKeys, showNewSetlist, updateSessionCache } from './setlists.queries';
import {
  appendOptimisticSongs,
  buildEntryBatch,
  type EntriesCache,
  type OptimisticSongAppend,
  removeEntryById,
  removeSetlistFromCache,
} from './setlists.utils';

const PRACTICE_SONGS_WRITE_SCOPE = { id: 'practice-songs-writes' } as const;

export interface SavePracticeSongsVariables {
  readonly practiceId: string;
  readonly setlistName: string;
  readonly plan: PracticeSongsSavePlan;
}

type Send = () => Promise<void>;

async function expectSuccess(sending: Promise<{ ok: boolean; status: number }>): Promise<void> {
  const response = await sending;
  if (!response.ok) throw new ApiError(response.status, `practice ${response.status}`, null);
}

export function selectOwnSetlistId(variables: SavePracticeSongsVariables): string | null {
  const { ownSetlistId, addSongIds } = variables.plan;
  if (ownSetlistId !== null) return ownSetlistId;
  return addSongIds.length === 0 ? null : readChosenId(variables);
}

function listAppends({ plan }: SavePracticeSongsVariables): OptimisticSongAppend[] {
  return plan.addSongIds.map((songId) => ({ songId, temporaryId: crypto.randomUUID() }));
}

const appendsByVariables = new WeakMap<SavePracticeSongsVariables, OptimisticSongAppend[]>();

function readAppends(variables: SavePracticeSongsVariables): OptimisticSongAppend[] {
  const appends = appendsByVariables.get(variables) ?? listAppends(variables);
  appendsByVariables.set(variables, appends);
  return appends;
}

function listAddedSongsSends(variables: SavePracticeSongsVariables): Send[] {
  const setlistId = selectOwnSetlistId(variables);
  const appends = readAppends(variables);
  if (setlistId === null || appends.length === 0) return [];
  const creation = { name: variables.setlistName, sessionId: variables.practiceId, id: setlistId };
  const batch = { param: { id: setlistId }, json: buildEntryBatch(appends) };
  const append: Send = () => expectSuccess(api.api.setlists[':id'].entries.batch.$post(batch));
  if (variables.plan.ownSetlistId !== null) return [append];
  return [() => expectSuccess(api.api.setlists.$post({ json: creation })), append];
}

function applyPracticeSongsPlan(variables: SavePracticeSongsVariables): Promise<void> {
  const { plan, practiceId } = variables;
  return sendInOrder([
    ...listAddedSongsSends(variables),
    ...plan.removedEntries.map(({ setlistId, entryId }): Send => {
      const param = { id: setlistId, entryId };
      return () => expectSuccess(api.api.setlists[':id'].entries[':entryId'].$delete({ param }));
    }),
    ...plan.unlinkedSetlistIds.map((setlistId): Send => {
      const param = { id: setlistId, sessionId: practiceId };
      return () => expectSuccess(api.api.setlists[':id'].sessions[':sessionId'].$delete({ param }));
    }),
  ]);
}

function rewriteEntries(
  queryClient: QueryClient,
  setlistId: string,
  rewrite: (cache: EntriesCache) => EntriesCache,
): void {
  writeKeepingStaleness<EntriesCache>(queryClient, setlistKeys.entriesOf(setlistId), (cache) =>
    cache === undefined ? cache : rewrite(cache),
  );
}

function showPlan(queryClient: QueryClient, variables: SavePracticeSongsVariables): void {
  const { plan, practiceId, setlistName } = variables;
  const setlistId = selectOwnSetlistId(variables);
  if (setlistId !== null) {
    if (plan.ownSetlistId === null)
      showNewSetlist(queryClient, setlistId, { name: setlistName, sessionId: practiceId });
    rewriteEntries(queryClient, setlistId, (cache) =>
      appendOptimisticSongs(cache, readAppends(variables)),
    );
  }
  for (const removed of plan.removedEntries) {
    rewriteEntries(queryClient, removed.setlistId, (cache) =>
      removeEntryById(cache, removed.entryId),
    );
  }
  for (const unlinkedId of plan.unlinkedSetlistIds) {
    updateSessionCache(queryClient, practiceId, (cache) =>
      removeSetlistFromCache(cache, unlinkedId),
    );
  }
}

// @FollowsBlueprint query-optimistic-mutation
export function useSavePracticeSongs() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: PRACTICE_SONGS_WRITE_SCOPE,
    mutationFn: applyPracticeSongsPlan,
    onMutate: async (variables: SavePracticeSongsVariables) => {
      await queryClient.cancelQueries({ queryKey: setlistKeys.all });
      showPlan(queryClient, variables);
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: setlistKeys.all });
    },
  });
}
