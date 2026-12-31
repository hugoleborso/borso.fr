/** @Feature team */

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMutation } from '@borso/shared/query-cache/row-mutation';
import type { InferResponseType } from 'hono/client';
import { api, refuseUnlessAccepted } from '../api.client';

const teamRoute = api.api.members.$get;
const adminRoute = api.api.members[':id'].admin.$put;
const passwordRoute = api.api.members[':id'].password.$post;

type TeamAnswer = InferResponseType<typeof teamRoute>;
export type TeamMember = TeamAnswer['members'][number];

export const membersKeys = {
  all: ['members'] as const,
};

// @FollowsBlueprint query-module
export function useTeam() {
  return useQuery({
    queryKey: membersKeys.all,
    queryFn: async () => {
      const response = await teamRoute();
      await refuseUnlessAccepted(response);
      return await response.json();
    },
  });
}

interface AdminChange {
  readonly memberId: string;
  readonly isAdmin: boolean;
}

// @FollowsBlueprint query-pessimistic-mutation
export function useChangeAdmin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ memberId, isAdmin }: AdminChange) => {
      const response = await adminRoute({ param: { id: memberId }, json: { isAdmin } });
      await refuseUnlessAccepted(response);
      return (await response.json()).member;
    },
    onSuccess: (changed) => {
      queryClient.setQueryData<TeamAnswer>(membersKeys.all, (known) =>
        known === undefined
          ? undefined
          : {
              members: known.members.map((member) => (member.id === changed.id ? changed : member)),
            },
      );
    },
  });
}

// @FollowsBlueprint query-uncached-mutation
export function useGivePassword() {
  return useMutation({
    mutationFn: async (memberId: string) => {
      const response = await passwordRoute({ param: { id: memberId } });
      await refuseUnlessAccepted(response);
      return (await response.json()).password;
    },
    gcTime: 0,
  });
}
