/** @Feature members */

import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { ApiError, api, isResponseSuccessful } from '../api.client';
import { refreshReadsDerivedFrom, writeKeepingStaleness } from './cache-write.queries';
import { instrumentKeys } from './instruments.queries';
import { predictMemberRoster } from './member-roster.core';
import { replaceEntityById, settleTemporaryEntity } from './optimistic.utils';
import type { Identified } from './repeated-creation.core';

const MEMBERS_WRITE_SCOPE = { id: 'members-writes' } as const;
const MEMBERS_API_ROOT = 'members';

type InstrumentsListResponse = InferResponseType<typeof api.api.instruments.$get>;

export const memberKeys = {
  all: ['members'] as const,
  list: () => [...memberKeys.all, 'list'] as const,
  instrumentsOf: (memberId: string) => [...memberKeys.all, 'instruments', memberId] as const,
};

type MembersListResponse = InferResponseType<typeof api.api.members.$get>;
export type ListedMember = MembersListResponse['members'][number];
type MemberRow = ListedMember;
type MemberCreateVariables = Identified<
  Parameters<typeof api.api.members.$post>[0]['json'] & { color: string }
>;
type MemberUpdateVariables = { id: string } & Parameters<
  (typeof api.api.members)[':id']['$put']
>[0]['json'];
type MemberInstrumentAssignment = { memberId: string } & Parameters<
  (typeof api.api.members)[':id']['instruments']['$put']
>[0]['json'];
type MemberInstrumentsResponse = InferResponseType<
  (typeof api.api.members)[':id']['instruments']['$get'],
  200
>;

// @FollowsBlueprint query-module
export function membersListQueryOptions() {
  return queryOptions({
    queryKey: memberKeys.list(),
    queryFn: async () => {
      const response = await api.api.members.$get();
      if (!response.ok) throw new ApiError(response.status, `members ${response.status}`, null);
      return response.json();
    },
  });
}

// @FollowsBlueprint query-module
export function useMembersList() {
  return useQuery(membersListQueryOptions());
}

export function useMemberInstruments(memberId: string, isEnabled = true) {
  return useQuery({
    queryKey: memberKeys.instrumentsOf(memberId),
    queryFn: async () => {
      const response = await api.api.members[':id'].instruments.$get({
        param: { id: memberId },
      });
      if (!response.ok) {
        throw new ApiError(response.status, `member-instruments ${response.status}`, null);
      }
      return response.json();
    },
    enabled: isEnabled,
  });
}

// @FollowsBlueprint query-optimistic-insert
export function useCreateMember() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: MEMBERS_WRITE_SCOPE,
    mutationKey: memberKeys.all,
    mutationFn: async (variables: MemberCreateVariables) => {
      const response = await api.api.members.$post({ json: variables });
      if (!isResponseSuccessful(response))
        throw new ApiError(response.status, `create ${response.status}`, null);
      return response.json();
    },
    onMutate: async (variables) => {
      const listKey = memberKeys.list();
      await queryClient.cancelQueries({ queryKey: listKey });
      const previousList = queryClient.getQueryData<MembersListResponse>(listKey);
      const temporaryId = variables.id;
      const inserted: MemberRow = {
        id: temporaryId,
        firstName: variables.firstName,
        color: variables.color,
        avatarS3Key: variables.avatarS3Key ?? null,
        phone: variables.phone ?? null,
        email: variables.email ?? null,
      };
      writeKeepingStaleness<MembersListResponse>(queryClient, listKey, (old) => {
        if (old === undefined) return old;
        return { members: [...old.members, inserted] };
      });
      return { previousList, temporaryId };
    },
    onSuccess: (data, _vars, context) => {
      writeKeepingStaleness<MembersListResponse>(queryClient, memberKeys.list(), (old) => {
        if (old === undefined) return old;
        return { members: settleTemporaryEntity(old.members, context.temporaryId, data.member) };
      });
    },
    onError: (_err, _vars, context) => {
      if (context?.previousList !== undefined) {
        writeKeepingStaleness(queryClient, memberKeys.list(), context.previousList);
      }
    },
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useUpdateMember() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: MEMBERS_WRITE_SCOPE,
    mutationKey: memberKeys.all,
    mutationFn: async (variables: MemberUpdateVariables) => {
      const { id, ...rest } = variables;
      const response = await api.api.members[':id'].$put({
        param: { id },
        json: rest,
      });
      if (!response.ok) throw new ApiError(response.status, `update ${response.status}`, null);
      return response.json();
    },
    onMutate: async (variables) => {
      const listKey = memberKeys.list();
      await queryClient.cancelQueries({ queryKey: listKey });
      const previousList = queryClient.getQueryData<MembersListResponse>(listKey);
      const { id, ...patch } = variables;
      writeKeepingStaleness<MembersListResponse>(queryClient, listKey, (old) => {
        if (old === undefined) return old;
        return {
          members: replaceEntityById(old.members, id, (member) => ({ ...member, ...patch })),
        };
      });
      return { previousList };
    },
    onSuccess: () => {
      refreshReadsDerivedFrom(queryClient, MEMBERS_API_ROOT, memberKeys.all[0]);
    },
    onError: (_err, _vars, context) => {
      if (context?.previousList !== undefined) {
        writeKeepingStaleness(queryClient, memberKeys.list(), context.previousList);
      }
    },
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useDeleteMember() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: MEMBERS_WRITE_SCOPE,
    mutationKey: memberKeys.all,
    mutationFn: async (variables: { id: string }) => {
      const response = await api.api.members[':id'].$delete({
        param: { id: variables.id },
      });
      if (!response.ok) throw new ApiError(response.status, `delete ${response.status}`, null);
      return response.json();
    },
    onMutate: async (variables) => {
      const listKey = memberKeys.list();
      await queryClient.cancelQueries({ queryKey: listKey });
      const previousList = queryClient.getQueryData<MembersListResponse>(listKey);
      writeKeepingStaleness<MembersListResponse>(queryClient, listKey, (old) => {
        if (old === undefined) return old;
        return { members: old.members.filter((member) => member.id !== variables.id) };
      });
      return { previousList };
    },
    onSuccess: () => {
      refreshReadsDerivedFrom(queryClient, MEMBERS_API_ROOT, memberKeys.all[0]);
    },
    onError: (_err, _vars, context) => {
      if (context?.previousList !== undefined) {
        writeKeepingStaleness(queryClient, memberKeys.list(), context.previousList);
      }
    },
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useAssignMemberInstruments() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: MEMBERS_WRITE_SCOPE,
    mutationKey: memberKeys.all,
    mutationFn: async (variables: MemberInstrumentAssignment) => {
      const { memberId, ...assignment } = variables;
      const response = await api.api.members[':id'].instruments.$put({
        param: { id: memberId },
        json: assignment,
      });
      if (!response.ok) throw new ApiError(response.status, `assign ${response.status}`, null);
      return response.json();
    },
    onMutate: async (variables) => {
      const rosterKey = memberKeys.instrumentsOf(variables.memberId);
      await queryClient.cancelQueries({ queryKey: rosterKey });
      const previousRoster = queryClient.getQueryData<MemberInstrumentsResponse>(rosterKey);
      const catalog = queryClient.getQueryData<InstrumentsListResponse>(instrumentKeys.list());
      writeKeepingStaleness<MemberInstrumentsResponse>(queryClient, rosterKey, (old) => {
        if (old === undefined) return old;
        return {
          instruments: predictMemberRoster(
            old.instruments,
            catalog?.instruments ?? [],
            variables.instrumentIds,
          ),
        };
      });
      return { previousRoster };
    },
    onError: (_err, variables, context) => {
      if (context?.previousRoster !== undefined) {
        writeKeepingStaleness(
          queryClient,
          memberKeys.instrumentsOf(variables.memberId),
          context.previousRoster,
        );
      }
    },
  });
}
