import { useMutation } from '@tanstack/react-query';
import type { BandChange } from './change-waiter.utils';

// @FollowsBlueprint hook-stateless-callback
export function useBandChange<Variables>(make: (variables: Variables) => BandChange) {
  return useMutation({
    mutationFn: async (variables: Variables) => await make(variables).answered,
  });
}
