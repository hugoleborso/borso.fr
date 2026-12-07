import { useQuery } from '@tanstack/react-query';
import { ApiError, api } from '../api.client';

export const weekLoadKeys = {
  all: ['week-load'] as const,
  week: () => [...weekLoadKeys.all, 'week'] as const,
};

// @FollowsBlueprint query-module
export function useWeekLoad() {
  return useQuery({
    queryKey: weekLoadKeys.week(),
    queryFn: async () => {
      const response = await api.api['week-load'].$get();
      if (!response.ok) {
        throw new ApiError(response.status, `week-load ${response.status}`, null);
      }
      return await response.json();
    },
  });
}
