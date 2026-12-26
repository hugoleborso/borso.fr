/** @Feature band */

import { queryOptions, useMutation, useQuery } from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { ApiError, api } from '../api.client';
import { leavePageFor } from '../page-location.adapter';

export const spotifyKeys = {
  all: ['spotify'] as const,
  connection: () => [...spotifyKeys.all, 'connection'] as const,
};

const STALE_ON_RETURN_FROM_SPOTIFY_MS = 0;

export type SpotifyConnectionView = InferResponseType<typeof api.api.spotify.connection.$get, 200>;

// @FollowsBlueprint query-module
export function spotifyConnectionQueryOptions() {
  return queryOptions({
    queryKey: spotifyKeys.connection(),
    queryFn: async (): Promise<SpotifyConnectionView> => {
      const response = await api.api.spotify.connection.$get();
      if (!response.ok) {
        throw new ApiError(response.status, `spotify-connection ${response.status}`, null);
      }
      return response.json();
    },
    staleTime: STALE_ON_RETURN_FROM_SPOTIFY_MS,
  });
}

export function useSpotifyConnection() {
  return useQuery(spotifyConnectionQueryOptions());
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
