import { useQuery } from '@tanstack/react-query';
import { ApiError, api } from '../api.client';

export const todayKeys = {
  all: ['today'] as const,
  overview: () => [...todayKeys.all, 'overview'] as const,
};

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
