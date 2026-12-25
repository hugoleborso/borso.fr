/** @Feature songs */

import { z } from 'zod';
import { ApiError } from '../api.client';

export interface TrackHolder {
  readonly songId: string;
  readonly songTitle: string;
}

export interface TakenDeezerTrack extends TrackHolder {
  readonly error: ApiError;
}

const deezerTrackTakenBodySchema = z.object({
  error: z.literal('deezer-track-taken'),
  songId: z.string(),
  songTitle: z.string(),
});

// @FollowsBlueprint core-failure-code-from-an-untrusted-body
export function readTrackHolder(body: unknown): TrackHolder | null {
  const taken = deezerTrackTakenBodySchema.safeParse(body);
  return taken.success ? { songId: taken.data.songId, songTitle: taken.data.songTitle } : null;
}

export function selectTakenTrack(error: unknown): TakenDeezerTrack | null {
  if (!(error instanceof ApiError)) return null;
  const holder = readTrackHolder(error.body);
  return holder === null ? null : { ...holder, error };
}
