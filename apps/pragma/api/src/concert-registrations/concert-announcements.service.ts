import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { listConcertAnnouncements } from './concert-registrations.repository';
import { projectAnnouncement } from './concert-registrations.service';
import type { AnnouncementView } from './concert-registrations.types';

export type ConcertAnnouncementView = AnnouncementView & { readonly sessionId: string };

// @FollowsBlueprint service-read-model
export async function listAnnouncements(now: Date): Promise<ConcertAnnouncementView[]> {
  const concerts = await listConcertAnnouncements();
  addWideEventFields({ 'concert.listed': concerts.length });
  return await Promise.all(
    concerts.map(async (concert) => ({
      sessionId: concert.id,
      ...(await projectAnnouncement(concert, now)),
    })),
  );
}
