/** @Feature standings */

import { useQuery } from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { api, refuseUnlessAccepted } from '../api.client';

const standingsRoute = api.api.standings.$get;

export type Standings = InferResponseType<typeof standingsRoute>;
export type RankedMember = Standings['ranking'][number];
export type WaitingMember = Standings['waiting'][number];
export type Race = Standings['race'];
export type StandingsRecord = Standings['records'][number];
export type StandingsDay = Standings['days'][number];

export const standingsKeys = {
  all: ['standings'] as const,
};

// @FollowsBlueprint query-module
export function useStandings() {
  return useQuery({
    queryKey: standingsKeys.all,
    queryFn: async () => {
      const response = await standingsRoute();
      await refuseUnlessAccepted(response);
      return await response.json();
    },
  });
}
