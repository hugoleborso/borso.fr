import { useQuery } from '@tanstack/react-query';
import { ApiError, api } from '../api';

export const LIVE_STATUS_POLL_INTERVAL_MS = 2_000;
const ARCHIVE_STALE_MS = 60_000;

// @FollowsBlueprint query-module
export const standingKeys = {
  all: ['standings'] as const,
  forEdition: (editionSlug: string) => [...standingKeys.all, editionSlug] as const,
  podium: (editionSlug: string) => [...standingKeys.all, editionSlug, 'podium'] as const,
  events: (editionSlug: string) => [...standingKeys.all, editionSlug, 'events'] as const,
};

/**
 * @Blueprint query-polling
 * @BlueprintName Polling Query
 * @BlueprintUsage Use for data that several screens watch and that changes without this client writing it.
 * @BlueprintDescription Carries the update through `refetchInterval` rather than through invalidation, so a write elsewhere never has to know which keys it touched. That also avoids the read after write trap on Aurora DSQL, where a `GET` fired straight after a write can be served by another connection that still sees the state from before the commit. The `enabled` flag keeps the poll off while the edition slug is unknown, so the hook can be called unconditionally.
 */
async function fetchStandings(editionSlug: string) {
  const response = await api.api.standings[':editionSlug'].$get({ param: { editionSlug } });
  if (!response.ok) throw new ApiError(response.status, await response.json().catch(() => null));
  return response.json();
}

async function fetchLiveEvents(editionSlug: string) {
  const response = await api.api.standings[':editionSlug'].events.$get({
    param: { editionSlug },
  });
  if (!response.ok) throw new ApiError(response.status, await response.json().catch(() => null));
  return response.json();
}

export function useStandings(editionSlug: string) {
  return useQuery({
    queryKey: standingKeys.forEdition(editionSlug),
    queryFn: async () => fetchStandings(editionSlug),
    refetchInterval: LIVE_STATUS_POLL_INTERVAL_MS,
    enabled: editionSlug !== '',
  });
}

export function useArchivedEditionPodium(editionSlug: string) {
  return useQuery({
    queryKey: standingKeys.podium(editionSlug),
    queryFn: async () => {
      const response = await api.api.standings[':editionSlug'].podium.$get({
        param: { editionSlug },
      });
      if (!response.ok)
        throw new ApiError(response.status, await response.json().catch(() => null));
      return response.json();
    },
    staleTime: ARCHIVE_STALE_MS,
    enabled: editionSlug !== '',
  });
}

// @FollowsBlueprint query-polling
export function useLiveEvents(editionSlug: string) {
  return useQuery({
    queryKey: standingKeys.events(editionSlug),
    queryFn: async () => fetchLiveEvents(editionSlug),
    refetchInterval: LIVE_STATUS_POLL_INTERVAL_MS,
    enabled: editionSlug !== '',
  });
}

export function useArchivedStandings(editionSlug: string) {
  return useQuery({
    queryKey: standingKeys.forEdition(editionSlug),
    queryFn: async () => fetchStandings(editionSlug),
    staleTime: ARCHIVE_STALE_MS,
    enabled: editionSlug !== '',
  });
}

export function useArchivedLiveEvents(editionSlug: string) {
  return useQuery({
    queryKey: standingKeys.events(editionSlug),
    queryFn: async () => fetchLiveEvents(editionSlug),
    staleTime: ARCHIVE_STALE_MS,
    enabled: editionSlug !== '',
  });
}
