/** @Feature songs */

import { and, eq, useLiveQuery } from '@tanstack/react-db';
import { useQuery } from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { useMemo } from 'react';
import { ApiError, api } from '../api.client';
import { useIsOnline } from '../online-status.hook';
import { useBandChange } from '../band/band-change.hook';
import type { BandRow } from '../band/band-lists.setup';
import { useBandRead, useBandRow } from '../band/band-read.hook';
import { changeBand, changeBandRow, readBand } from '../band/band.setup';
import type { Identified } from './repeated-creation.core';
import {
  buildOptimisticSong,
  canAskSongPreview,
  describeSongUpdate,
  mergeSongUpdate,
  type SongSeen,
} from './song-cache.core';

export const songKeys = {
  all: ['songs'] as const,
  search: (query: string) => [...songKeys.all, 'search', query] as const,
  preview: (id: string) => [...songKeys.all, 'preview', id] as const,
};

export type ExternalSongHit = InferResponseType<
  typeof api.api.songs.search.$get,
  200
>['hits'][number];
export type SongRecord = BandRow<'songs'>;
type SongCreateVariables = Parameters<typeof api.api.songs.$post>[0]['json'];
type SongUpdateVariables = { id: string } & SongSeen &
  Omit<Parameters<(typeof api.api.songs)[':id']['$put']>[0]['json'], 'seen' | 'sourceTracksSeen'>;

/**
 * @Blueprint query-band-read
 * @BlueprintName Read Of The Band
 * @BlueprintUsage Use for every list or row the phone keeps. One hook per screen need, in the module of its domain.
 * @BlueprintDescription A live query reads the rows from the collections of the started band, in the order the server gives them, with the changes still waiting drawn over them. `useBandRead` holds the rows back until each list they come from was read once, so a screen tells a list nobody read from an empty one. The hook sends no request, and shows with no network what it shows with it.
 */
export function useSongsList() {
  const { collections } = readBand();
  const { data: songs } = useLiveQuery((query) =>
    query.from({ song: collections.songs }).orderBy(({ song }) => song.createdAt, 'desc'),
  );
  return useBandRead(
    ['songs'],
    useMemo(() => ({ songs }), [songs]),
  );
}

// @FollowsBlueprint query-band-read
export function useSong(id: string) {
  const { collections } = readBand();
  const { data: song } = useLiveQuery((query) =>
    query
      .from({ song: collections.songs })
      .where(({ song: row }) => eq(row.id, id))
      .findOne(),
  );
  return useBandRow(
    ['songs'],
    useMemo(() => (song === undefined ? undefined : { song }), [song]),
    { page: { collection: 'songs', key: id } },
  );
}

// @FollowsBlueprint query-module
export function useSongSearch(query: string) {
  return useQuery({
    queryKey: songKeys.search(query),
    queryFn: async () => {
      const response = await api.api.songs.search.$get({ query: { q: query } });
      if (!response.ok) throw new ApiError(response.status, `search ${response.status}`, null);
      return response.json();
    },
    enabled: query.trim().length > 0,
  });
}

const MILLISECONDS_PER_MINUTE = 60_000;
const PREVIEW_STALE_MINUTES = 10;
const PREVIEW_GC_MINUTES = 1;

// @FollowsBlueprint query-module
export function useSongPreview(id: string, isEnabled: boolean) {
  const isOnline = useIsOnline();
  const { collections } = readBand();
  const { data: sent } = useLiveQuery((query) =>
    query
      .from({ song: collections.songs })
      .where(({ song }) => and(eq(song.id, id), eq(song.$hasPendingWrites, false)))
      .findOne(),
  );
  return useQuery({
    queryKey: songKeys.preview(id),
    queryFn: async () => {
      const response = await api.api.songs[':id'].preview.$get({ param: { id } });
      if (!response.ok) throw new ApiError(response.status, `preview ${response.status}`, null);
      return response.json();
    },
    enabled: canAskSongPreview({ isEnabled, isOnServer: sent !== undefined, isOnline }),
    staleTime: PREVIEW_STALE_MINUTES * MILLISECONDS_PER_MINUTE,
    gcTime: PREVIEW_GC_MINUTES * MILLISECONDS_PER_MINUTE,
  });
}

// @FollowsBlueprint query-band-change
export function useCreateSong() {
  const { songs } = readBand().collections;
  return useBandChange(
    (variables: Identified<SongCreateVariables>) =>
      changeBand('createSong', () => {
        songs.insert(buildOptimisticSong(variables.id, new Date().toISOString(), variables));
      }),
    { content: ['title'] },
  );
}

// @FollowsBlueprint query-band-change
export function useUpdateSong() {
  const { songs } = readBand().collections;
  return useBandChange((variables: SongUpdateVariables) => {
    const { id, seen: _seen, sourceTracksSeen: _sourceTracksSeen, ...patch } = variables;
    const { seen, ...input } = describeSongUpdate(patch, variables, songs.get(id));
    return changeBandRow<object>('updateSong', 'songs', id, {
      patch,
      seen,
      input,
      draw: () => {
        songs.update(id, (song) => {
          Object.assign(song, mergeSongUpdate(song, patch));
        });
      },
    });
  });
}

// @FollowsBlueprint query-band-change
export function useDeleteSong() {
  const { songs } = readBand().collections;
  return useBandChange(({ id }: { readonly id: string }) =>
    changeBand('deleteSong', () => {
      const isListed = songs.has(id);
      if (isListed) songs.delete(id);
    }),
  );
}
