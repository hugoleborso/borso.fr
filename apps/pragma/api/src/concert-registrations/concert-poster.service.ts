import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { mintChartGetUrl } from '../uploads/uploads.service';
import { isConcert } from './concert-registrations.core';
import { findConcertAnnouncement } from './concert-registrations.repository';
import { refuse, type Refused } from './concert-registrations.types';

export type PosterOutcome = { kind: 'ok'; signedUrl: string } | Refused;

// @FollowsBlueprint service-orchestration
export async function readPoster(sessionId: string, now: Date): Promise<PosterOutcome> {
  addWideEventFields({ 'concert.id': sessionId });
  const concert = await findConcertAnnouncement(sessionId);
  if (!isConcert(concert)) return refuse('not-a-concert');
  if (concert.posterS3Key === null) return refuse('no-poster');
  const minted = await mintChartGetUrl({ objectKey: concert.posterS3Key, now });
  return { kind: 'ok', signedUrl: minted.getUrl };
}
