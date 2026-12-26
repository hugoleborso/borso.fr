/** @Feature concert-registrations */

import { eq, useLiveQuery } from '@tanstack/react-db';
import { useMutation } from '@tanstack/react-query';
import { z } from 'zod';
import { useBandChange } from '../band/band-change.hook';
import type { BandRow } from '../band/band-lists.setup';
import { useBandRow } from '../band/band-read.hook';
import { askBand, changeBandRow, keepAnsweredRows, readBand } from '../band/band.setup';
import { savePoster } from './concert-poster.queries';

type Announcement = BandRow<'announcements'>;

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

type AnnouncementEdit = Pick<Announcement, 'sessionId' | 'message' | 'prizeLabel' | 'prizeIcon'>;

// @FollowsBlueprint query-band-change
export function useSaveConcertAnnouncement() {
  const { announcements } = readBand().collections;
  return useBandChange(({ sessionId, ...patch }: AnnouncementEdit) =>
    changeBandRow('saveAnnouncement', 'announcements', sessionId, {
      patch,
      draw: () => {
        announcements.update(sessionId, (announcement) => {
          Object.assign(announcement, patch);
        });
      },
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useRemoveConcertPoster() {
  const { announcements } = readBand().collections;
  return useBandChange(({ sessionId }: Pick<Announcement, 'sessionId'>) =>
    changeBandRow('saveConcertPoster', 'announcements', sessionId, {
      patch: { posterUrl: null },
      draw: () => {
        announcements.update(sessionId, (announcement) => {
          Object.assign(announcement, { posterUrl: null });
        });
      },
      input: { sessionId, posterS3Key: null },
    }),
  );
}

interface PosterVariables {
  readonly sessionId: string;
  readonly poster: File;
}

// @FollowsBlueprint query-pessimistic-mutation
export function useSaveConcertPoster() {
  return useMutation({
    mutationFn: async ({ sessionId, poster }: PosterVariables) => {
      const posterS3Key = await savePoster(sessionId, poster);
      const about = { collection: 'announcements', key: sessionId } as const;
      const { answered } = askBand('saveConcertPoster', about, { sessionId, posterS3Key });
      const { data: saved } = savedAnnouncementSchema.safeParse(await answered);
      if (saved !== undefined) await keepAnsweredRows('announcements', [{ ...saved, sessionId }]);
    },
  });
}
