import { type QueryClient, useQuery } from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { ApiError, api } from '../api.client';
import type { PendingCountKey } from './cache-updates.core';

export const todayKeys = {
  all: ['today'] as const,
  overview: () => [...todayKeys.all, 'overview'] as const,
};

type TodayResponse = InferResponseType<typeof api.api.today.$get, 200>;
type TodayCountKey = 'readyDraftCount' | PendingCountKey;

export async function shiftTodayCount(
  queryClient: QueryClient,
  countKey: TodayCountKey,
  delta: number,
): Promise<() => void> {
  const overviewKey = todayKeys.overview();
  await queryClient.cancelQueries({ queryKey: overviewKey });
  const shiftBy = (difference: number) => {
    queryClient.setQueryData<TodayResponse>(overviewKey, (old) =>
      old === undefined ? old : { ...old, [countKey]: Math.max(0, old[countKey] + difference) },
    );
  };
  const readCount = () => queryClient.getQueryData<TodayResponse>(overviewKey)?.[countKey] ?? 0;
  const countBefore = readCount();
  shiftBy(delta);
  const difference = readCount() - countBefore;
  return () => shiftBy(-difference);
}

// @FollowsBlueprint query-module
export function useToday() {
  return useQuery({
    queryKey: todayKeys.overview(),
    queryFn: async () => {
      const response = await api.api.today.$get();
      if (!response.ok) throw new ApiError(response.status, `today ${response.status}`, null);
      return await response.json();
    },
  });
}
