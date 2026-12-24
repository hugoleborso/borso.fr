import { useQuery } from '@tanstack/react-query';
import { ApiError, api } from '../api.client';
import { nameDayPlan } from './named-texts.core';

export const dayPlanKeys = {
  all: ['day-plan'] as const,
  plan: () => [...dayPlanKeys.all, 'plan'] as const,
};

// @FollowsBlueprint query-module
export function useDayPlan() {
  return useQuery({
    queryKey: dayPlanKeys.plan(),
    select: nameDayPlan,
    queryFn: async () => {
      const response = await api.api['day-plan'].$get();
      if (!response.ok) {
        throw new ApiError(response.status, `day-plan ${response.status}`, null);
      }
      return await response.json();
    },
  });
}
