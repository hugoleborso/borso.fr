import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';
import {
  type Mutation,
  useMutation,
  useMutationState,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { pickThrottledRetryDelay, shouldRetryThrottledClick } from '../throttled-click.utils';
import { keepUnclaimedRequest, type UnclaimedRequestDto } from '../unclaimed-request.utils';
import { api, readApiError } from '../api';
import { readAgainAfterRefusal } from '../change-conflict.utils';
import { editionSettingsKeys } from './edition-settings.queries';
import type { RowSend } from '../row-send.types';

// @FollowsBlueprint query-module
export const registrationKeys = {
  all: ['registration'] as const,
  everyMine: () => [...registrationKeys.all, 'mine'] as const,
  mine: (editionSlug: string) => [...registrationKeys.everyMine(), editionSlug] as const,
  unclaimed: (editionSlug: string) => [...registrationKeys.all, 'unclaimed', editionSlug] as const,
  profile: () => [...registrationKeys.all, 'profile'] as const,
  waiver: () => [...registrationKeys.all, 'waiver'] as const,
  teams: () => [...registrationKeys.all, 'team'] as const,
  team: (code: string) => [...registrationKeys.teams(), code] as const,
  admin: (editionSlug: string) => [...registrationKeys.all, 'admin', editionSlug] as const,
  adminAction: () => [...registrationKeys.all, 'admin-action'] as const,
};

export type ProfileVariables = Parameters<typeof api.api.me.profile.$put>[0]['json'];

export type ShotgunRequestVariables = Parameters<
  (typeof api.api)['shotgun-requests']['$post']
>[0]['json'];

export interface WaiverVariables {
  readonly editionSlug: string;
  readonly textVersion: string;
}

export interface AdminRegistrationActionVariables {
  readonly requestId: string;
}

export function useMyRegistration(editionSlug: string, isEnabled = true) {
  return useQuery({
    queryKey: registrationKeys.mine(editionSlug),
    queryFn: async () => {
      const response = await api.api.me.registration.$get({ query: { editionSlug } });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
    enabled: isEnabled && editionSlug !== '',
  });
}

async function fetchMyProfile() {
  const response = await api.api.me.profile.$get();
  if (!response.ok) throw await readApiError(response);
  return response.json();
}

export function useMyProfile(isEnabled = true) {
  return useQuery({
    queryKey: registrationKeys.profile(),
    queryFn: fetchMyProfile,
    enabled: isEnabled,
  });
}

export function useCurrentWaiver() {
  return useQuery({
    queryKey: registrationKeys.waiver(),
    queryFn: async () => {
      const response = await api.api.waiver.current.$get();
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
    staleTime: Number.POSITIVE_INFINITY,
  });
}

export function useTeamByCode(code: string, isEnabled = true) {
  return useQuery({
    queryKey: registrationKeys.team(code),
    queryFn: async () => {
      const response = await api.api.teams[':code'].$get({ param: { code } });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
    enabled: isEnabled && code !== '',
    retry: false,
  });
}

export function useAdminRegistrations(editionSlug: string) {
  return useQuery({
    queryKey: registrationKeys.admin(editionSlug),
    queryFn: async () => {
      const response = await api.api.admin.registrations.$get({ query: { editionSlug } });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
    enabled: editionSlug !== '',
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useReplaceProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variables: ProfileVariables) => {
      const response = await api.api.me.profile.$put({ json: variables });
      if (response.ok) return { stored: (await response.json()).profile, refusal: null };
      return await readAgainAfterRefusal(
        await readApiError(response),
        async () => (await fetchMyProfile()).profile,
      );
    },
    onSuccess: ({ stored }) => {
      queryClient.setQueryData(registrationKeys.profile(), { profile: stored });
    },
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useRequestSeat() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variables: ShotgunRequestVariables) => {
      const response = await api.api['shotgun-requests'].$post({ json: variables });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
    retry: shouldRetryThrottledClick,
    retryDelay: () => pickThrottledRetryDelay(Math.random),
    onSuccess: (answer, variables) => {
      void queryClient.invalidateQueries({
        queryKey: editionSettingsKeys.public(variables.editionSlug),
      });
      if ('unclaimedRequest' in answer) {
        keepUnclaimedRequest(deviceStorage, answer.unclaimedRequest);
        queryClient.setQueryData(
          registrationKeys.unclaimed(variables.editionSlug),
          (current: readonly UnclaimedRequestDto[] | undefined) => [
            ...(current ?? []).filter(
              (stored) => stored.requestId !== answer.unclaimedRequest.requestId,
            ),
            answer.unclaimedRequest,
          ],
        );
        return;
      }
      queryClient.setQueryData(registrationKeys.mine(variables.editionSlug), answer);
    },
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useAcceptWaiver() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variables: WaiverVariables) => {
      const response = await api.api.me.waiver.$post({ json: variables });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: registrationKeys.all });
    },
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useDeclareTransferSent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (editionSlug: string) => {
      const response = await api.api.me.registration['transfer-declared'].$post({
        json: { editionSlug },
      });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
    onSuccess: (answer, editionSlug) => {
      queryClient.setQueryData(registrationKeys.mine(editionSlug), answer);
    },
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useWithdrawMyRegistration() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (editionSlug: string) => {
      const response = await api.api.me.registration.withdraw.$post({ json: { editionSlug } });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
    onSuccess: (answer, editionSlug) => {
      queryClient.setQueryData(registrationKeys.mine(editionSlug), answer);
    },
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useJoinTeam() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (code: string) => {
      const response = await api.api.teams[':code'].members.$post({ param: { code } });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: registrationKeys.all });
    },
  });
}

const ADMIN_ACTION_BY_NAME = {
  paid: async (requestId: string) =>
    api.api.admin.registrations[':id'].paid.$post({ param: { id: requestId } }),
  refunded: async (requestId: string) =>
    api.api.admin.registrations[':id'].refunded.$post({ param: { id: requestId } }),
  withdrawn: async (requestId: string) =>
    api.api.admin.registrations[':id'].withdrawn.$post({ param: { id: requestId } }),
} as const;

export type AdminRegistrationAction = keyof typeof ADMIN_ACTION_BY_NAME;

export function useRequestsBeingActedOn(): ReadonlySet<string | undefined> {
  const requestIds = useMutationState({
    filters: { mutationKey: registrationKeys.adminAction(), status: 'pending' },
    select: ({ state }: Mutation<unknown, Error, AdminRegistrationActionVariables>) =>
      state.variables?.requestId,
  });
  return new Set(requestIds);
}

// @FollowsBlueprint query-pessimistic-mutation
export function useAdminRegistrationAction(
  editionSlug: string,
  action: AdminRegistrationAction,
): RowSend<AdminRegistrationActionVariables> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: registrationKeys.adminAction(),
    mutationFn: async (variables: AdminRegistrationActionVariables) => {
      const response = await ADMIN_ACTION_BY_NAME[action](variables.requestId);
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: registrationKeys.admin(editionSlug) });
    },
  });
}
