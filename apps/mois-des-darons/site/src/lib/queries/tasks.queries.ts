/** @Feature tasks */

import { useQuery } from '@tanstack/react-query';
import { api, refuseUnlessAccepted } from '../api.client';

export const tasksKeys = {
  all: ['tasks'] as const,
};

// @FollowsBlueprint query-module
export function useTasks() {
  return useQuery({
    queryKey: tasksKeys.all,
    queryFn: async () => {
      const response = await api.api.tasks.$get();
      await refuseUnlessAccepted(response);
      return await response.json();
    },
  });
}
