/** @Feature concert-registrations */

import { PRAGMA_REQUEST_HEADERS } from '@domain/request-headers.core';
import { useQuery } from '@tanstack/react-query';
import { useMutation } from '@borso/shared/query-cache/row-mutation';
import type { InferResponseType } from 'hono/client';
import { z } from 'zod';
import { ApiError, api } from '../api.client';
import {
  forgetRegistration,
  rememberFirstRegistration,
  type StoredRegistration,
} from '../registration-token.adapter';
import { STALE_ON_EVERY_VISIT_MS } from './network-retry.core';
import { isRegistrationGone } from '../../routes/concerts/concert-sign-up.core';

export const concertRegistrationKeys = {
  all: ['concert-registrations'] as const,
  upcoming: () => [...concertRegistrationKeys.all, 'upcoming'] as const,
  members: () => [...concertRegistrationKeys.all, 'members'] as const,
  ofAnotherConcert: (sessionId: string) =>
    [...concertRegistrationKeys.all, 'of-another-concert', sessionId] as const,
  remembered: (registrationId: string) =>
    [...concertRegistrationKeys.all, 'remembered', registrationId] as const,
};

const concertRegistrationsApi = api.api['concert-registrations'];

const CHECKED_ONCE_PER_VISIT = Infinity;

type UpcomingConcertsResponse = InferResponseType<typeof concertRegistrationsApi.upcoming.$get>;
export type UpcomingConcert = UpcomingConcertsResponse['concerts'][number];

// @FollowsBlueprint query-module
export function useUpcomingConcerts() {
  return useQuery({
    queryKey: concertRegistrationKeys.upcoming(),
    queryFn: async () => {
      const response = await api.api['concert-registrations'].upcoming.$get();
      if (!response.ok) throw new ApiError(response.status, `upcoming ${response.status}`, null);
      return response.json();
    },
    staleTime: STALE_ON_EVERY_VISIT_MS,
  });
}

export function useConcertMemberNames(isEnabled: boolean) {
  return useQuery({
    queryKey: concertRegistrationKeys.members(),
    queryFn: async () => {
      const response = await api.api['concert-registrations'].members.$get();
      if (!response.ok) throw new ApiError(response.status, `members ${response.status}`, null);
      return response.json();
    },
    enabled: isEnabled,
  });
}

const createdRegistrationSchema = z.object({
  registrationId: z.string().min(1),
  editToken: z.string().min(1),
});

export interface RegisterVariables {
  readonly sessionId: string;
  readonly firstName: string;
  readonly email: string;
}

// @FollowsBlueprint query-pessimistic-mutation
export function useRegisterForConcert() {
  return useMutation({
    content: ['firstName', 'email'],
    mutationFn: async (variables: RegisterVariables): Promise<StoredRegistration> => {
      const response = await concertRegistrationsApi.concerts[':sessionId'].registrations.$post({
        param: { sessionId: variables.sessionId },
        json: { firstName: variables.firstName, email: variables.email },
      });
      const body: unknown = await response.json().catch(() => null);
      const created = createdRegistrationSchema.safeParse(body);
      if (!created.success)
        throw new ApiError(response.status, `register ${response.status}`, body);
      return created.data;
    },
    onSuccess: (registration, variables) => {
      rememberFirstRegistration(variables.sessionId, registration);
    },
  });
}

export interface RememberedRegistrationCheck {
  readonly isStanding: boolean;
}

const NOTHING_REMEMBERED: StoredRegistration = { registrationId: '', editToken: '' };

export function useRememberedRegistrationCheck(
  sessionId: string,
  remembered: StoredRegistration | null,
) {
  const registration = remembered ?? NOTHING_REMEMBERED;
  return useQuery({
    queryKey: concertRegistrationKeys.remembered(registration.registrationId),
    queryFn: async (): Promise<RememberedRegistrationCheck> => {
      const response = await concertRegistrationsApi.registrations[':registrationId'].$get(
        { param: { registrationId: registration.registrationId } },
        { headers: { [PRAGMA_REQUEST_HEADERS.registrationToken]: registration.editToken } },
      );
      const isGone = isRegistrationGone(response.status);
      if (isGone) {
        forgetRegistration(sessionId);
        return { isStanding: false };
      }
      if (!response.ok) throw new ApiError(response.status, `check ${response.status}`, null);
      return { isStanding: true };
    },
    enabled: remembered !== null,
    staleTime: CHECKED_ONCE_PER_VISIT,
    retry: false,
  });
}

interface AmendVariables extends StoredRegistration {
  readonly comingForMemberId: string | null;
  readonly wishedTrackId: string | null;
}

// @FollowsBlueprint query-pessimistic-mutation
export function useAmendRegistration() {
  return useMutation({
    content: ['editToken'],
    mutationFn: async (variables: AmendVariables) => {
      const response = await concertRegistrationsApi.registrations[':registrationId'].$patch(
        {
          param: { registrationId: variables.registrationId },
          json: {
            comingForMemberId: variables.comingForMemberId,
            ...(variables.wishedTrackId === null ? {} : { wishedTrackId: variables.wishedTrackId }),
          },
        },
        {
          headers: {
            [PRAGMA_REQUEST_HEADERS.registrationToken]: variables.editToken,
          },
        },
      );
      if (!response.ok) {
        const refusal: unknown = await response.json().catch(() => null);
        throw new ApiError(response.status, `amend ${response.status}`, refusal);
      }
      return response.json();
    },
  });
}
