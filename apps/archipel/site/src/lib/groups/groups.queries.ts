/** @Feature groups */

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMutation } from '@borso/shared/query-cache/row-mutation';
import type { InferResponseType } from 'hono/client';
import { api, refuseUnlessAccepted } from '../api.client';
import { saveSeatToken } from '../device-profile.store';
import { shouldRetryGroupRead } from './group-keys.core';

const groupsRoute = api.api.groups;
const groupRoute = api.api.groups[':id'];

export type GroupSummary = InferResponseType<typeof groupsRoute.$get>['groups'][number];
export type GroupMember = GroupSummary['members'][number];
export type GroupLiveGame = NonNullable<GroupSummary['liveGame']>;
export type LeaderboardAnswer = InferResponseType<typeof groupRoute.leaderboard.$get>;
export type LeaderboardRow = LeaderboardAnswer['rows'][number];
export type GroupGameResult = LeaderboardAnswer['games'][number];

export interface GroupCreation {
  readonly name: string;
  readonly fromGame?: string;
}

export const groupKeys = {
  all: ['groups'] as const,
  list: () => [...groupKeys.all, 'list'] as const,
  detail: (id: string) => [...groupKeys.all, 'detail', id] as const,
  leaderboard: (id: string) => [...groupKeys.all, 'leaderboard', id] as const,
};

// @FollowsBlueprint query-module
export function useMyGroups() {
  return useQuery({
    queryKey: groupKeys.list(),
    queryFn: async () => {
      const response = await groupsRoute.$get();
      await refuseUnlessAccepted(response);
      return (await response.json()).groups;
    },
  });
}

export function useGroup(id: string) {
  return useQuery({
    queryKey: groupKeys.detail(id),
    queryFn: async () => {
      const response = await groupRoute.$get({ param: { id } });
      await refuseUnlessAccepted(response);
      return (await response.json()).group;
    },
    retry: shouldRetryGroupRead,
  });
}

export function useLeaderboard(id: string) {
  return useQuery({
    queryKey: groupKeys.leaderboard(id),
    queryFn: async () => {
      const response = await groupRoute.leaderboard.$get({ param: { id } });
      await refuseUnlessAccepted(response);
      return await response.json();
    },
    retry: shouldRetryGroupRead,
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useCreateGroup() {
  const queryClient = useQueryClient();
  return useMutation({
    content: ['name'],
    mutationFn: async (creation: GroupCreation) => {
      const response = await groupsRoute.$post({ json: creation });
      await refuseUnlessAccepted(response);
      return (await response.json()).group;
    },
    onSuccess: async (group) => {
      queryClient.setQueryData(groupKeys.detail(group.id), group);
      await queryClient.invalidateQueries({ queryKey: groupKeys.list() });
    },
  });
}

export function useStartGroupGame(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const response = await groupRoute.games.$post({ param: { id } });
      await refuseUnlessAccepted(response);
      const answer = await response.json();
      if (answer.seatToken !== null) saveSeatToken(answer.code, answer.seatToken);
      return answer;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: groupKeys.all });
    },
  });
}

export function useLeaveGroup(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const response = await groupRoute.members.me.$delete({ param: { id } });
      await refuseUnlessAccepted(response);
      return (await response.json()).hasLeft;
    },
    onSuccess: async () => {
      queryClient.removeQueries({ queryKey: groupKeys.detail(id) });
      await queryClient.invalidateQueries({ queryKey: groupKeys.list() });
    },
  });
}
