/** @Feature band */

import { useLiveQuery } from '@tanstack/react-db';
import { useQuery } from '@tanstack/react-query';
import { useMutation } from '@borso/shared/query-cache/row-mutation';
import { ApiError, api } from '../api.client';
import { bandListKey } from '../band/band-lists.core';
import type { BandRow } from '../band/band-lists.setup';
import { useBandRead } from '../band/band-read.hook';
import { readBand } from '../band/band.setup';
import { leavePageFor } from '../page-location.adapter';
import { STALE_ON_EVERY_VISIT_MS } from './network-retry.core';

export type SpotifyConnectionView = BandRow<'spotifyConnection'>;

function useReadAgainAtEveryVisit(): void {
  useQuery({
    queryKey: bandListKey('spotifyConnection'),
    staleTime: STALE_ON_EVERY_VISIT_MS,
  });
}

// @FollowsBlueprint query-band-read
export function useSpotifyConnection() {
  const { collections } = readBand();
  useReadAgainAtEveryVisit();
  const { data: connection } = useLiveQuery((query) =>
    query.from({ connection: collections.spotifyConnection }).findOne(),
  );
  return useBandRead(['spotifyConnection'], connection);
}

// @FollowsBlueprint query-uncached-mutation
export function useStartSpotifyAuthorization() {
  return useMutation({
    mutationFn: async () => {
      const response = await api.api.spotify.authorization.$post();
      if (!response.ok) {
        throw new ApiError(response.status, `spotify-authorization ${response.status}`, null);
      }
      return response.json();
    },
    onSuccess: ({ authorizeUrl }) => leavePageFor(authorizeUrl),
  });
}
