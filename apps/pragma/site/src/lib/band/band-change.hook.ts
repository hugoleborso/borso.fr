import { type ContentField, useMutation } from '@borso/shared/query-cache/row-mutation';
import type { BandChange } from './change-waiter.utils';

// @FollowsBlueprint hook-stateless-callback
export function useBandChange<Variables, Content extends ContentField<Variables> = never>(
  make: (variables: Variables) => BandChange,
  options: { readonly content?: readonly Content[] } = {},
) {
  return useMutation({
    ...options,
    mutationFn: async (variables: Variables) => await make(variables).answered,
  });
}
