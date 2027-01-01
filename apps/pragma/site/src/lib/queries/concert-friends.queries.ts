/** @Feature concert-registrations */

import { PRAGMA_REQUEST_HEADERS } from '@domain/request-headers.core';
import { useLiveQuery } from '@tanstack/react-db';
// eslint-disable-next-line no-restricted-imports -- a removal that fails puts the whole list back
import { useIsMutating, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMutation } from '@borso/shared/query-cache/row-mutation';
import { useMemo } from 'react';
import { z } from 'zod';
import { ApiError, api, readErrorBody } from '../api.client';
import { useIsOnline } from '../online-status.hook';
import { useBandChange } from '../band/band-change.hook';
import { bandListKey, type KeptList } from '../band/band-lists.core';
import type { BandRow } from '../band/band-lists.setup';
import { useBandRead } from '../band/band-read.hook';
import { isRefusedStatus } from '../band/change-verdict.core';
import { askBand, changeBand, keepAnsweredRows, readBand } from '../band/band.setup';
import { rollBackWrite, writeKeepingStaleness } from './cache-write.queries';
import { type RegistrationsPlace, selectFriendsSource } from './concert-friends.core';
import { CONCERT_CHANGE_REQUESTS } from './concert-change-requests.queries';
import { concertRegistrationKeys } from './concert-registrations.queries';
import { STALE_ON_EVERY_VISIT_MS } from './network-retry.core';

const REGISTRATIONS_WRITE_SCOPE = { id: 'concert-registrations-writes' } as const;

export type ConcertRegistrationEntry = BandRow<'registrations'>;

interface Registrations {
  readonly registrations: readonly ConcertRegistrationEntry[];
}

const drawnSchema = z.object({
  registrations: z.array(
    z.object({
      id: z.string(),
      firstName: z.string(),
      email: z.string(),
      registeredAt: z.string(),
      drawnAt: z.string().nullable(),
      comingFor: z.object({ id: z.string(), firstName: z.string() }).nullable(),
      wishedSong: z.object({ id: z.string(), title: z.string(), artist: z.string() }).nullable(),
    }),
  ),
});

function useRegistrationsPlace(sessionId: string): RegistrationsPlace {
  const { data: list } = useQuery<KeptList<unknown>>({
    queryKey: bandListKey('registrations'),
    enabled: false,
  });
  if (list === undefined) return 'unknown';
  return list.sessionId === sessionId ? 'on-the-phone' : 'on-the-server';
}

function useRegistrationsOfNextConcert(sessionId: string) {
  const { collections } = readBand();
  const { data: registrations } = useLiveQuery((query) =>
    query
      .from({ registration: collections.registrations })
      .orderBy(({ registration }) => registration.registeredAt, 'desc')
      .orderBy(({ registration }) => registration.id),
  );
  return useBandRead(
    ['sessions', 'registrations'],
    useMemo((): Registrations => ({ registrations }), [registrations]),
    sessionId,
  );
}

// @FollowsBlueprint query-module
function useRegistrationsOfAnotherConcert(sessionId: string, isEnabled: boolean) {
  return useQuery({
    queryKey: concertRegistrationKeys.ofAnotherConcert(sessionId),
    queryFn: async (): Promise<Registrations> => {
      const response = await api.api['concert-registrations'].concerts[
        ':sessionId'
      ].registrations.$get({ param: { sessionId } });
      if (!response.ok)
        throw new ApiError(response.status, `registrations ${response.status}`, null);
      return response.json();
    },
    staleTime: STALE_ON_EVERY_VISIT_MS,
    enabled: isEnabled,
  });
}

export function useAreFriendsOutOfReach(sessionId: string): boolean {
  const isOnline = useIsOnline();
  return selectFriendsSource(useRegistrationsPlace(sessionId), isOnline) === 'out-of-reach';
}

// @FollowsBlueprint query-band-read
export function useConcertRegistrations(sessionId: string) {
  const isOnline = useIsOnline();
  const source = selectFriendsSource(useRegistrationsPlace(sessionId), isOnline);
  const kept = useRegistrationsOfNextConcert(sessionId);
  const asked = useRegistrationsOfAnotherConcert(sessionId, source === 'server');
  return source === 'phone' ? kept : asked;
}

async function sendNow(
  request: keyof typeof CONCERT_CHANGE_REQUESTS,
  input: unknown,
): Promise<unknown> {
  const headers = { [PRAGMA_REQUEST_HEADERS.idempotencyKey]: crypto.randomUUID() };
  const answer = await CONCERT_CHANGE_REQUESTS[request].send({
    mutations: [],
    input,
    options: { headers },
  });
  const body = await readErrorBody(answer);
  const isRefused = isRefusedStatus(answer.status);
  if (isRefused) throw new ApiError(answer.status, `${request} ${answer.status}`, body);
  return body;
}

interface Removal {
  readonly sessionId: string;
  readonly registrationId: string;
}

// @FollowsBlueprint query-optimistic-mutation
function useRemoveRegistrationOfAnotherConcert(sessionId: string) {
  const queryClient = useQueryClient();
  const queryKey = concertRegistrationKeys.ofAnotherConcert(sessionId);
  return useMutation({
    scope: REGISTRATIONS_WRITE_SCOPE,
    mutationKey: concertRegistrationKeys.all,
    mutationFn: async (removal: Removal) => await sendNow('removeRegistration', removal),
    onMutate: async ({ registrationId }) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<Registrations>(queryKey);
      writeKeepingStaleness<Registrations>(queryClient, queryKey, (old) =>
        old === undefined
          ? old
          : { registrations: old.registrations.filter(({ id }) => id !== registrationId) },
      );
      return { previous };
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
    onError: (_error, _removal, context) => {
      rollBackWrite(queryClient, queryKey, context?.previous);
      void queryClient.invalidateQueries({ queryKey });
    },
  });
}

// @FollowsBlueprint query-band-change
export function useRemoveConcertRegistration(sessionId: string) {
  const { registrations } = readBand().collections;
  const isOnThePhone = useRegistrationsPlace(sessionId) === 'on-the-phone';
  const kept = useBandChange((removal: Removal) =>
    changeBand(
      'removeRegistration',
      () => {
        const isListed = registrations.has(removal.registrationId);
        if (isListed) registrations.delete(removal.registrationId);
      },
      removal,
    ),
  );
  const sentNow = useRemoveRegistrationOfAnotherConcert(sessionId);
  return isOnThePhone ? kept : sentNow;
}

export function useAreRegistrationsWritten(): boolean {
  return useIsMutating({ mutationKey: concertRegistrationKeys.all }) > 0;
}

// @FollowsBlueprint query-pessimistic-mutation
export function useDrawWinners(sessionId: string) {
  const queryClient = useQueryClient();
  const queryKey = concertRegistrationKeys.ofAnotherConcert(sessionId);
  const isOnThePhone = useRegistrationsPlace(sessionId) === 'on-the-phone';
  return useMutation({
    mutationKey: concertRegistrationKeys.all,
    mutationFn: async ({ replacesWinners }: { readonly replacesWinners: boolean }) => {
      const input = { sessionId, replacesWinners };
      if (isOnThePhone) {
        const about = { collection: 'sessions', key: sessionId } as const;
        const answer = await askBand('drawWinners', about, input).answered;
        const { data: kept } = drawnSchema.safeParse(answer);
        if (kept !== undefined) await keepAnsweredRows('registrations', kept.registrations);
        return;
      }
      const drawn = drawnSchema.parse(await sendNow('drawWinners', input));
      await queryClient.cancelQueries({ queryKey });
      writeKeepingStaleness<Registrations>(queryClient, queryKey, drawn);
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey });
    },
  });
}

// @FollowsBlueprint query-band-read
export function useFanWishSongIds() {
  const { collections } = readBand();
  const { data: wishes } = useLiveQuery((query) => query.from({ wish: collections.fanWishes }));
  return useBandRead(
    ['fanWishes'],
    useMemo(() => ({ songIds: wishes.map(({ songId }) => songId) }), [wishes]),
  );
}
