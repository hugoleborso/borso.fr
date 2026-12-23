/** @Feature songs */

import { z } from 'zod';
import { ApiError } from '../api.client';

export interface TakenDeezerTrack {
  readonly songId: string;
  readonly songTitle: string;
  readonly error: ApiError;
}

const deezerTrackTakenBodySchema = z.object({
  error: z.literal('deezer-track-taken'),
  songId: z.string(),
  songTitle: z.string(),
});

// @FollowsBlueprint core-failure-code-from-an-untrusted-body
export function selectTakenTrack(error: unknown): TakenDeezerTrack | null {
  if (!(error instanceof ApiError)) return null;
  const taken = deezerTrackTakenBodySchema.safeParse(error.body);
  if (!taken.success) return null;
  return { songId: taken.data.songId, songTitle: taken.data.songTitle, error };
}
