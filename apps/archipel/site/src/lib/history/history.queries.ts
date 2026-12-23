/** @Feature history */

import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { api, refuseUnlessAccepted } from '../api.client';
import { readReplaySource } from '../replay/replay-answer.core';

const historyRoute = api.api.me.history.$get;
const statisticsRoute = api.api.games[':code'].statistics.$get;

export type HistoryPage = InferResponseType<typeof historyRoute>;
export type HistoryEntry = HistoryPage['games'][number];
export type StatisticsAnswer = InferResponseType<typeof statisticsRoute>;

const REPLAY_START_REVISION = '0';
const FIRST_PAGE: string | null = null;
const FINISHED_GAME_STALE_TIME = Number.POSITIVE_INFINITY;

export const historyKeys = {
  all: ['history'] as const,
  pages: () => [...historyKeys.all, 'pages'] as const,
  statistics: (code: string) => [...historyKeys.all, 'statistics', code] as const,
  replay: (code: string) => [...historyKeys.all, 'replay', code] as const,
};

// @FollowsBlueprint query-module
export function useHistory() {
  return useInfiniteQuery({
    queryKey: historyKeys.pages(),
    initialPageParam: FIRST_PAGE,
    queryFn: async ({ pageParam }) => {
      const response = await historyRoute({
        query: pageParam === null ? {} : { cursor: pageParam },
      });
      await refuseUnlessAccepted(response);
      return await response.json();
    },
    getNextPageParam: (page) => page.next,
  });
}

export function useGameStatistics(code: string) {
  return useQuery({
    queryKey: historyKeys.statistics(code),
    queryFn: async () => {
      const response = await statisticsRoute({ param: { code } });
      await refuseUnlessAccepted(response);
      return await response.json();
    },
    staleTime: FINISHED_GAME_STALE_TIME,
  });
}

export function useReplaySource(code: string) {
  return useQuery({
    queryKey: historyKeys.replay(code),
    queryFn: async () => {
      const response = await api.api.games[':code'].replay.$get({
        param: { code },
        query: { revision: REPLAY_START_REVISION },
      });
      await refuseUnlessAccepted(response);
      const body: unknown = await response.json();
      return readReplaySource(body);
    },
    staleTime: FINISHED_GAME_STALE_TIME,
  });
}
