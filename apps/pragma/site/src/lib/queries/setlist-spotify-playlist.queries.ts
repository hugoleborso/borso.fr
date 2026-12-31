/** @Feature setlists */

import { useQueryClient } from '@tanstack/react-query';
import { useMutation } from '@borso/shared/query-cache/row-mutation';
import type { InferResponseType } from 'hono/client';
import { ApiError, api, readErrorBody } from '../api.client';
import { bandListKey } from '../band/band-lists.core';
import { mergeAnsweredFields, whenWaitingBandChangesLeft } from '../band/band.setup';

type ExportRoute = (typeof api.api.setlists)[':id']['spotify-playlist']['$put'];

export type ExportRefusalCode = Extract<
  InferResponseType<ExportRoute, 404 | 409 | 502>,
  { readonly error: string }
>['error'];

export interface ExportSetlistVariables {
  readonly setlistId: string;
  readonly untitledName: string;
}

// @FollowsBlueprint query-settled-from-the-write-response
export function useExportSetlistToSpotify() {
  const queryClient = useQueryClient();
  return useMutation({
    content: ['untitledName'],
    mutationFn: async ({ setlistId, untitledName }: ExportSetlistVariables) => {
      await whenWaitingBandChangesLeft();
      const response = await api.api.setlists[':id']['spotify-playlist'].$put({
        param: { id: setlistId },
        json: { name: untitledName },
      });
      if (!response.ok) {
        throw new ApiError(
          response.status,
          `spotify-playlist ${response.status}`,
          await readErrorBody(response),
        );
      }
      const { setlist, songs } = await response.json();
      const { id, spotifyPlaylist } = setlist;
      await mergeAnsweredFields('setlists', [{ id, spotifyPlaylist }]);
      const answers = songs.map((song) => ({ ...song, sourceTracks: [...song.sourceTracks] }));
      await mergeAnsweredFields('songs', answers);
    },
    onError: () =>
      void queryClient.invalidateQueries({ queryKey: bandListKey('spotifyConnection') }),
  });
}
