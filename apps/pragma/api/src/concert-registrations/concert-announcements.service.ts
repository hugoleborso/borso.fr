import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { listConcertAnnouncements } from './concert-registrations.repository';
import { projectAnnouncement } from './concert-registrations.service';
import type { AnnouncementView } from './concert-registrations.types';

export type ConcertAnnouncementView = AnnouncementView & { readonly sessionId: string };

// @FollowsBlueprint service-read-model
export async function listAnnouncements(): Promise<ConcertAnnouncementView[]> {
  const concerts = await listConcertAnnouncements();
  addWideEventFields({ 'concert.listed': concerts.length });
  return concerts.map((concert) => ({ sessionId: concert.id, ...projectAnnouncement(concert) }));
}
