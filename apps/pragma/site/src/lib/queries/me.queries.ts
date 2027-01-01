/** @Feature auth */

import { useLiveQuery } from '@tanstack/react-db';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMutation } from '@borso/shared/query-cache/row-mutation';
import type { InferResponseType } from 'hono/client';
import { z } from 'zod';
import { ApiError, api } from '../api.client';
import { useBandChange } from '../band/band-change.hook';
import { forgetEtag } from '../band/confirmed-changes.utils';
import { bandListKey } from '../band/band-lists.core';
import type { BandRow } from '../band/band-lists.setup';
import { useBandRead } from '../band/band-read.hook';
import { changeBand, changeBandRow, readBand } from '../band/band.setup';
import type { ChangeOf } from '../band/refused-changes.core';
import { startPasskeyEnrolment } from '../passkey.adapter';
import { freeSlotsKeys } from './free-slots.queries';
import { rollBackWrite, writeKeepingStaleness } from './cache-write.queries';
import { replaceEntityById } from './optimistic.utils';

const ME_WRITE_SCOPE = { id: 'me-writes' } as const;

export const meKeys = {
  all: ['me'] as const,
  passkeys: () => [...meKeys.all, 'passkeys'] as const,
};

type PasskeysResponse = InferResponseType<typeof api.api.me.passkeys.$get>;

export type SignedInMember = BandRow<'me'>;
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

// @FollowsBlueprint query-band-read
export function useSignedInMember() {
  const { collections } = readBand();
  const { data: member } = useLiveQuery((query) =>
    query.from({ member: collections.me }).findOne(),
  );
  return useBandRead(['me'], member);
}

// @FollowsBlueprint query-module
export function usePasskeys(isEnabled: boolean) {
  return useQuery({
    queryKey: meKeys.passkeys(),
    queryFn: async (): Promise<PasskeySummary[]> => {
      const response = await api.api.me.passkeys.$get();
      await throwOnFailure(response, 'passkeys');
      const body = await response.json();
      return 'passkeys' in body ? body.passkeys : [];
    },
    enabled: isEnabled,
  });
}

type ContactEdit = ChangeOf<Partial<Pick<SignedInMember, 'phone' | 'email'>>>;

// @FollowsBlueprint query-band-change
export function useSaveContactDetails() {
  const { collections, memberId } = readBand();
  return useBandChange(({ seen, ...patch }: ContactEdit) =>
    changeBandRow('saveContactDetails', 'me', memberId, {
      patch,
      draw: () => {
        collections.me.update(memberId, (member) => {
          Object.assign(member, patch);
        });
      },
      seen,
    }),
  );
}

export type CalendarFeedSummary = SignedInMember['calendarFeeds'][number];

// @FollowsBlueprint query-settled-from-the-write-response
export function useAddCalendarFeed() {
  const queryClient = useQueryClient();
  const { collections, memberId } = readBand();
  return useMutation({
    mutationFn: async (variables: { address: string }) => {
      const response = await api.api.me['calendar-feeds'].$post({ json: variables });
      await throwOnFailure(response, 'calendar-feed');
      return await response.json();
    },
    onSuccess: async (body) => {
      if (!('calendarFeeds' in body)) return;
      await collections.me.utils.writeUpdate({ memberId, calendarFeeds: body.calendarFeeds });
      forgetEtag(queryClient, bandListKey('me'));
      await queryClient.invalidateQueries({ queryKey: freeSlotsKeys.all });
    },
  });
}

// @FollowsBlueprint query-band-change
export function useRemoveCalendarFeed() {
  const { collections, memberId } = readBand();
  return useBandChange((removed: { readonly id: string }) =>
    changeBand(
      'removeCalendarFeed',
      () => {
        collections.me.update(memberId, (member) => {
          Object.assign(member, {
            calendarFeeds: member.calendarFeeds.filter(({ id }) => id !== removed.id),
          });
        });
      },
      removed,
    ),
  );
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
    content: ['label'],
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
      rollBackWrite(queryClient, passkeysKey, context?.snapshot);
      void queryClient.invalidateQueries({ queryKey: passkeysKey });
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
      rollBackWrite(queryClient, passkeysKey, context?.snapshot);
      void queryClient.invalidateQueries({ queryKey: passkeysKey });
    },
    onSuccess: (_body, { passkeyId }) => {
      writeKeepingStaleness<PasskeySummary[]>(queryClient, passkeysKey, (passkeys) =>
        passkeys === undefined ? passkeys : withoutPasskey(passkeys, passkeyId),
      );
    },
  });
}
