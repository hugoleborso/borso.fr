/** @Feature setlists */

import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { ApiError, api, readErrorBody } from '../api.client';
import { writeEachKeepingStaleness, writeKeepingStaleness } from './cache-write.queries';
import { ENTRY_WRITE_SCOPE } from './setlist-entries.queries';
import { setlistKeys, updateEverySessionCache, updateListCache } from './setlists.queries';
import { showPlaylistInCache } from './setlists.utils';
import { mergeSpotifyAnswers } from './song-cache.core';
import { type SongRecord, songKeys } from './songs.queries';
import { spotifyKeys } from './spotify.queries';

type ExportRoute = (typeof api.api.setlists)[':id']['spotify-playlist']['$put'];

export type ExportRefusalCode = Extract<
  InferResponseType<ExportRoute, 404 | 409 | 502>,
  { readonly error: string }
>['error'];

export interface ExportSetlistVariables {
  readonly setlistId: string;
  readonly name: string;
}

// @FollowsBlueprint query-settled-from-the-write-response
export function useExportSetlistToSpotify() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: ENTRY_WRITE_SCOPE,
    mutationFn: async ({ setlistId, name }: ExportSetlistVariables) => {
      const response = await api.api.setlists[':id']['spotify-playlist'].$put({
        param: { id: setlistId },
        json: { name },
      });
      if (!response.ok) {
        throw new ApiError(
          response.status,
          `spotify-playlist ${response.status}`,
          await readErrorBody(response),
        );
      }
      return response.json();
    },
    onSuccess: ({ setlist, songs: answers }) => {
      writeKeepingStaleness(queryClient, setlistKeys.detail(setlist.id), { setlist });
      const showPlaylist = (cache: Parameters<typeof showPlaylistInCache>[0]) =>
        showPlaylistInCache(cache, setlist.id, setlist.spotifyPlaylist);
      updateListCache(queryClient, showPlaylist);
      updateEverySessionCache(queryClient, showPlaylist);
      writeKeepingStaleness<{ songs: SongRecord[] }>(queryClient, songKeys.list(), (cache) =>
        cache === undefined ? cache : { songs: mergeSpotifyAnswers(cache.songs, answers) },
      );
      writeEachKeepingStaleness<{ song: SongRecord }>(queryClient, songKeys.details(), (cache) => {
        const [song] = cache === undefined ? [] : mergeSpotifyAnswers([cache.song], answers);
        return song === undefined ? cache : { song };
      });
    },
    onError: () => void queryClient.invalidateQueries({ queryKey: spotifyKeys.connection() }),
  });
}
