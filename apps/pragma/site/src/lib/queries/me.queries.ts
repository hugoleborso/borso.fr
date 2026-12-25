/** @Feature auth */

import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { z } from 'zod';
import { ApiError, api } from '../api.client';
import { startPasskeyEnrolment } from '../passkey.adapter';
import { freeSlotsKeys } from './free-slots.queries';
import { writeKeepingStaleness } from './cache-write.queries';
import { replaceEntityById } from './optimistic.utils';

const UNKNOWN_MEMBER_STATUS = 404;
const ME_WRITE_SCOPE = { id: 'me-writes' } as const;

export const meKeys = {
  all: ['me'] as const,
  profile: () => [...meKeys.all, 'profile'] as const,
  passkeys: () => [...meKeys.all, 'passkeys'] as const,
};

type MeResponse = InferResponseType<typeof api.api.me.$get>;
type PasskeysResponse = InferResponseType<typeof api.api.me.passkeys.$get>;

export type SignedInMember = Extract<MeResponse, { memberId: string }>;
export type PasskeySummary = Extract<PasskeysResponse, { passkeys: unknown }>['passkeys'][number];

const returnedPasskeySchema = z.object({
  passkey: z.object({ id: z.string(), label: z.string(), createdAt: z.string() }),
});

function readReturnedPasskey(body: unknown): PasskeySummary {
  const returned = returnedPasskeySchema.safeParse(body);
  if (!returned.success) throw new ApiError(0, 'passkey-response', body);
  return returned.data.passkey;
}

function withoutPasskey(passkeys: readonly PasskeySummary[], passkeyId: string): PasskeySummary[] {
  return passkeys.filter((passkey) => passkey.id !== passkeyId);
}

async function throwOnFailure(response: Response, label: string) {
  if (response.ok) return;
  const failureBody: unknown = await response.json().catch(() => null);
  throw new ApiError(response.status, `${label} ${String(response.status)}`, failureBody);
}

// @FollowsBlueprint query-module
export function signedInMemberQueryOptions() {
  return queryOptions({
    queryKey: meKeys.profile(),
    queryFn: async (): Promise<SignedInMember | null> => {
      const response = await api.api.me.$get();
      const isUnknownMember = response.status === UNKNOWN_MEMBER_STATUS;
      if (isUnknownMember) return null;
      await throwOnFailure(response, 'me');
      const body = await response.json();
      return 'memberId' in body ? body : null;
    },
  });
}

// @FollowsBlueprint query-module
export function useSignedInMember() {
  return useQuery(signedInMemberQueryOptions());
}

export function usePasskeys() {
  return useQuery({
    queryKey: meKeys.passkeys(),
    queryFn: async (): Promise<PasskeySummary[]> => {
      const response = await api.api.me.passkeys.$get();
      await throwOnFailure(response, 'passkeys');
      const body = await response.json();
      return 'passkeys' in body ? body.passkeys : [];
    },
  });
}

export function useSaveContactDetails() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variables: { phone: string | null; email: string | null }) => {
      const response = await api.api.me.contact.$put({ json: variables });
      await throwOnFailure(response, 'contact');
      return await response.json();
    },
    scope: ME_WRITE_SCOPE,
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: meKeys.profile() });
      const previous = queryClient.getQueryData<SignedInMember | null>(meKeys.profile());
      writeKeepingStaleness<SignedInMember | null>(queryClient, meKeys.profile(), (member) =>
        member === null || member === undefined ? member : { ...member, ...variables },
      );
      return { previous };
    },
    onError: (_error, _variables, context) => {
      writeKeepingStaleness(queryClient, meKeys.profile(), context?.previous);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: meKeys.profile() });
    },
  });
}

export type CalendarFeedSummary = SignedInMember['calendarFeeds'][number];

function withCalendarFeeds(
  member: SignedInMember | null | undefined,
  calendarFeeds: readonly CalendarFeedSummary[],
): SignedInMember | null | undefined {
  return member === null || member === undefined ? member : { ...member, calendarFeeds };
}

// @FollowsBlueprint query-settled-from-the-write-response
export function useAddCalendarFeed() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variables: { address: string }) => {
      const response = await api.api.me['calendar-feeds'].$post({ json: variables });
      await throwOnFailure(response, 'calendar-feed');
      return await response.json();
    },
    onSuccess: async (body) => {
      if (!('calendarFeeds' in body)) return;
      writeKeepingStaleness<SignedInMember | null>(queryClient, meKeys.profile(), (member) =>
        withCalendarFeeds(member, body.calendarFeeds),
      );
      await queryClient.invalidateQueries({ queryKey: freeSlotsKeys.all });
    },
  });
}

export function useRemoveCalendarFeed() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variables: { id: string }) => {
      const response = await api.api.me['calendar-feeds'][':id'].$delete({
        param: { id: variables.id },
      });
      await throwOnFailure(response, 'calendar-feed-remove');
      return await response.json();
    },
    onSuccess: async (body) => {
      if (!('calendarFeeds' in body)) return;
      writeKeepingStaleness<SignedInMember | null>(queryClient, meKeys.profile(), (member) =>
        withCalendarFeeds(member, body.calendarFeeds),
      );
      await queryClient.invalidateQueries({ queryKey: freeSlotsKeys.all });
    },
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: async (variables: { currentPassword: string; newPassword: string }) => {
      const response = await api.api.me.password.$put({ json: variables });
      await throwOnFailure(response, 'password');
      return await response.json();
    },
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useRegisterPasskey() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variables: { label: string }) => {
      const optionsResponse = await api.api.me.passkeys.options.$post();
      await throwOnFailure(optionsResponse, 'passkey-options');
      const attestation = await startPasskeyEnrolment(await optionsResponse.json());
      const response = await api.api.me.passkeys.$post({
        json: { label: variables.label, response: attestation },
      });
      await throwOnFailure(response, 'passkey-register');
      return readReturnedPasskey(await response.json());
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: meKeys.passkeys() });
    },
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useRenamePasskey() {
  const queryClient = useQueryClient();
  const passkeysKey = meKeys.passkeys();
  return useMutation({
    scope: ME_WRITE_SCOPE,
    mutationFn: async (variables: { passkeyId: string; label: string }) => {
      const response = await api.api.me.passkeys[':passkeyId'].$patch({
        param: { passkeyId: variables.passkeyId },
        json: { label: variables.label },
      });
      await throwOnFailure(response, 'passkey-rename');
      return readReturnedPasskey(await response.json());
    },
    onMutate: async ({ passkeyId, label }) => {
      await queryClient.cancelQueries({ queryKey: passkeysKey });
      const snapshot = queryClient.getQueryData<PasskeySummary[]>(passkeysKey);
      if (snapshot !== undefined) {
        writeKeepingStaleness<PasskeySummary[]>(
          queryClient,
          passkeysKey,
          replaceEntityById(snapshot, passkeyId, (passkey) => ({ ...passkey, label })),
        );
      }
      return { snapshot };
    },
    onError: (_error, _variables, context) => {
      if (context?.snapshot !== undefined) {
        writeKeepingStaleness<PasskeySummary[]>(queryClient, passkeysKey, context.snapshot);
      }
    },
    onSuccess: (renamed) => {
      writeKeepingStaleness<PasskeySummary[]>(queryClient, passkeysKey, (passkeys) =>
        passkeys?.map((passkey) => (passkey.id === renamed.id ? renamed : passkey)),
      );
    },
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useRemovePasskey() {
  const queryClient = useQueryClient();
  const passkeysKey = meKeys.passkeys();
  return useMutation({
    scope: ME_WRITE_SCOPE,
    mutationFn: async (variables: { passkeyId: string }) => {
      const response = await api.api.me.passkeys[':passkeyId'].$delete({
        param: { passkeyId: variables.passkeyId },
      });
      await throwOnFailure(response, 'passkey-remove');
      return variables.passkeyId;
    },
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: passkeysKey });
      const snapshot = queryClient.getQueryData<PasskeySummary[]>(passkeysKey);
      if (snapshot !== undefined) {
        writeKeepingStaleness<PasskeySummary[]>(
          queryClient,
          passkeysKey,
          withoutPasskey(snapshot, variables.passkeyId),
        );
      }
      return { snapshot };
    },
    onError: (_error, _variables, context) => {
      if (context?.snapshot !== undefined) {
        writeKeepingStaleness<PasskeySummary[]>(queryClient, passkeysKey, context.snapshot);
      }
    },
  });
}
