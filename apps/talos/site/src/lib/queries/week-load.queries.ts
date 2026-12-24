import { useQuery } from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { ApiError, api } from '../api.client';
import { nameWeekLoad } from './named-texts.core';

export const weekLoadKeys = {
  all: ['week-load'] as const,
  week: () => [...weekLoadKeys.all, 'week'] as const,
};

type WeekLoadResponse = InferResponseType<(typeof api.api)['week-load']['$get'], 200>;
export type ListedWeekDay = NonNullable<WeekLoadResponse['week']>['days'][number];
export type WeekEveningKind = NonNullable<ListedWeekDay['eveningKind']>;

// @FollowsBlueprint query-module
export function useWeekLoad() {
  return useQuery({
    queryKey: weekLoadKeys.week(),
    select: nameWeekLoad,
    queryFn: async () => {
      const response = await api.api['week-load'].$get();
      if (!response.ok) {
        throw new ApiError(response.status, `week-load ${response.status}`, null);
      }
      return await response.json();
    },
  });
}
