import { z } from 'zod';
import { isRegistrationGone } from '../../routes/concerts/concert-sign-up.core';
import { api } from '../api.client';
import type { BandChangeRequests } from '../band/change-runner.setup';
import { namePosterSeen, nameWhatWasSeen, readSubject } from './change-request-body.core';

const REMOVED_STATUS = 204;

const posterInput = z.object({
  sessionId: z.string(),
  posterS3Key: z.string().nullable(),
  seen: z.object({ posterS3Key: z.string().nullable() }).optional(),
});
const removalInput = z.object({ sessionId: z.string(), registrationId: z.string() });
const drawInput = z.object({ sessionId: z.string(), replacesWinners: z.boolean() });

// @FollowsBlueprint query-band-change
export const CONCERT_CHANGE_REQUESTS = {
  saveAnnouncement: {
    written: 'concert-registrations',
    send: async (change) => {
      const sent = readSubject(change, 'announcements');
      return await api.api['concert-registrations'].concerts[':sessionId'].announcement.$patch(
        { param: { sessionId: sent.id }, json: nameWhatWasSeen(sent, sent.changes) },
        change.options,
      );
    },
  },
  saveConcertPoster: {
    written: 'concert-registrations',
    send: async ({ input, options }) => {
      const { sessionId, ...poster } = posterInput.parse(input);
      return await api.api['concert-registrations'].concerts[':sessionId'].announcement.$patch(
        { param: { sessionId }, json: poster },
        options,
      );
    },
    seeNow: ({ input }, { announcements }) =>
      namePosterSeen(announcements.get(posterInput.parse(input).sessionId)).seen,
  },
  removeRegistration: {
    written: 'concert-registrations',
    send: async ({ input, options }) => {
      const answer = await api.api['concert-registrations'].concerts[':sessionId'].registrations[
        ':registrationId'
      ].$delete({ param: removalInput.parse(input) }, options);
      const isAlreadyRemoved = isRegistrationGone(answer.status);
      return isAlreadyRemoved ? new Response(null, { status: REMOVED_STATUS }) : answer;
    },
  },
  drawWinners: {
    written: 'concert-registrations',
    send: async ({ input, options }) => {
      const { sessionId, replacesWinners } = drawInput.parse(input);
      return await api.api['concert-registrations'].concerts[':sessionId'].registrations.draw.$post(
        { param: { sessionId }, json: { replacesWinners } },
        options,
      );
    },
  },
} as const satisfies BandChangeRequests;
