import { useQuery } from '@tanstack/react-query';
import { ApiError, api } from '../api.client';

export const focusKeys = {
  all: ['focus'] as const,
  current: () => [...focusKeys.all, 'current'] as const,
};

// @FollowsBlueprint query-module
export function useFocus() {
  return useQuery({
    queryKey: focusKeys.current(),
    queryFn: async () => {
      const response = await api.api.focus.$get();
      if (!response.ok) {
        throw new ApiError(response.status, `focus ${response.status}`, null);
      }
      return await response.json();
    },
  });
}
