/** @Feature concert-registrations */

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ApiError, api } from '../api.client';
import { writeKeepingStaleness } from './cache-write.queries';
import {
  CONCERT_REGISTRATIONS_WRITE_SCOPE,
  concertRegistrationKeys,
  type RegistrationsResponse,
} from './concert-registrations.queries';
import { isAlreadyDrawn } from './draw-refusal.core';

interface DrawVariables {
  readonly sessionId: string;
  readonly replacesWinners: boolean;
}

// @FollowsBlueprint query-pessimistic-mutation
export function useDrawWinners() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: CONCERT_REGISTRATIONS_WRITE_SCOPE,
    mutationKey: concertRegistrationKeys.all,
    mutationFn: async ({ sessionId, replacesWinners }: DrawVariables) => {
      const response = await api.api['concert-registrations'].concerts[
        ':sessionId'
      ].registrations.draw.$post({ param: { sessionId }, json: { replacesWinners } });
      if (!response.ok) throw new ApiError(response.status, `draw ${response.status}`, null);
      return response.json();
    },
    onSuccess: async (drawn, { sessionId }) => {
      const key = concertRegistrationKeys.registrations(sessionId);
      await queryClient.cancelQueries({ queryKey: key });
      writeKeepingStaleness<RegistrationsResponse>(queryClient, key, drawn);
    },
    onError: async (error, { sessionId }) => {
      if (!isAlreadyDrawn(error)) return;
      await queryClient.invalidateQueries({
        queryKey: concertRegistrationKeys.registrations(sessionId),
      });
    },
  });
}
