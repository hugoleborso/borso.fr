/** @Feature successes */

import { useQuery } from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { api, refuseUnlessAccepted } from '../api.client';

const successesRoute = api.api.successes.$get;

export type Success = InferResponseType<typeof successesRoute>['successes'][number];

export const successesKeys = {
  all: ['successes'] as const,
};

// @FollowsBlueprint query-module
export function useSuccesses() {
  return useQuery({
    queryKey: successesKeys.all,
    queryFn: async () => {
      const response = await successesRoute();
      await refuseUnlessAccepted(response);
      return await response.json();
    },
  });
}
