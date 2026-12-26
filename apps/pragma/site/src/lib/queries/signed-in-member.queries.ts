/** @Feature auth */

import { queryOptions } from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { ApiError, api, readErrorBody } from '../api.client';

const UNKNOWN_MEMBER_STATUS = 404;

export const signedInMemberKeys = {
  all: ['me'] as const,
  profile: () => [...signedInMemberKeys.all, 'profile'] as const,
};

type SignedInMember = Extract<InferResponseType<typeof api.api.me.$get>, { memberId: string }>;

// @FollowsBlueprint query-module
export function signedInMemberQueryOptions() {
  return queryOptions({
    queryKey: signedInMemberKeys.profile(),
    queryFn: async (): Promise<SignedInMember | null> => {
      const response = await api.api.me.$get();
      const isUnknownMember = response.status === UNKNOWN_MEMBER_STATUS;
      if (isUnknownMember) return null;
      if (!response.ok) {
        throw new ApiError(
          response.status,
          `me ${String(response.status)}`,
          await readErrorBody(response),
        );
      }
      const body = await response.json();
      return 'memberId' in body ? body : null;
    },
  });
}
