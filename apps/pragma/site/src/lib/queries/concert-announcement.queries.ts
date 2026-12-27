/** @Feature concert-registrations */

import { eq, useLiveQuery } from '@tanstack/react-db';
import { useMutation } from '@tanstack/react-query';
import { z } from 'zod';
import { useBandChange } from '../band/band-change.hook';
import type { BandRow } from '../band/band-lists.setup';
import { useBandRow } from '../band/band-read.hook';
import { askBand, changeBandRow, keepAnsweredRows, readBand } from '../band/band.setup';
import type { SeenByAuthor } from '../band/refused-changes.core';
import { namePosterSeen } from './change-request-body.core';
import { savePoster } from './concert-poster.queries';

type Announcement = BandRow<'announcements'>;

const NO_POSTER = { posterS3Key: null, posterUrl: null } as const;

const savedAnnouncementSchema = z.looseObject({ posterUrl: z.string().nullable() });

// @FollowsBlueprint query-band-read
export function useConcertAnnouncement(sessionId: string) {
  const { collections } = readBand();
  const { data: announcement } = useLiveQuery((query) =>
    query
      .from({ announcement: collections.announcements })
      .where(({ announcement: row }) => eq(row.sessionId, sessionId))
      .findOne(),
  );
  return useBandRow(['announcements'], announcement, { ownerId: sessionId });
}

type AnnouncementEdit = Pick<Announcement, 'sessionId'> &
  Partial<Pick<Announcement, 'message' | 'prizeLabel' | 'prizeIcon'>> & {
    readonly seen: SeenByAuthor;
  };

// @FollowsBlueprint query-band-change
export function useSaveConcertAnnouncement() {
  const { announcements } = readBand().collections;
  return useBandChange(({ sessionId, seen, ...patch }: AnnouncementEdit) =>
    changeBandRow('saveAnnouncement', 'announcements', sessionId, {
      patch,
      draw: () => {
        announcements.update(sessionId, (announcement) => {
          Object.assign(announcement, patch);
        });
      },
      seen,
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useRemoveConcertPoster() {
  const { announcements } = readBand().collections;
  return useBandChange(({ sessionId }: Pick<Announcement, 'sessionId'>) =>
    changeBandRow('saveConcertPoster', 'announcements', sessionId, {
      patch: NO_POSTER,
      draw: () => {
        announcements.update(sessionId, (announcement) => {
          Object.assign(announcement, NO_POSTER);
        });
      },
      seen: 'as-shown',
      input: { sessionId, posterS3Key: null, ...namePosterSeen(announcements.get(sessionId)) },
    }),
  );
}

interface PosterVariables {
  readonly sessionId: string;
  readonly poster: File;
}

// @FollowsBlueprint query-pessimistic-mutation
export function useSaveConcertPoster() {
  const { announcements } = readBand().collections;
  return useMutation({
    mutationFn: async ({ sessionId, poster }: PosterVariables) => {
      const seen = namePosterSeen(announcements.get(sessionId));
      const posterS3Key = await savePoster(sessionId, poster);
      const about = { collection: 'announcements', key: sessionId } as const;
      const { answered } = askBand('saveConcertPoster', about, { sessionId, posterS3Key, ...seen });
      const { data: saved } = savedAnnouncementSchema.safeParse(await answered);
      if (saved !== undefined) await keepAnsweredRows('announcements', [{ ...saved, sessionId }]);
    },
  });
}
