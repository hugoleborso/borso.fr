/** @Feature songs */

import { z } from 'zod';
import { ApiError } from '../api.client';
import { ChangeSetAsideError } from '../change-set-aside.utils';

export interface TakenDeezerTrack {
  readonly songId: string;
  readonly songTitle: string;
}

export interface SongSaveRefusal {
  readonly isGenericFailureShown: boolean;
  readonly takenTrack: TakenDeezerTrack | null;
}

export const NO_SAVE_REFUSAL: SongSaveRefusal = { isGenericFailureShown: false, takenTrack: null };

const GENERIC_REFUSAL: SongSaveRefusal = { isGenericFailureShown: true, takenTrack: null };

const deezerTrackTakenBodySchema = z.object({
  error: z.literal('deezer-track-taken'),
  songId: z.string(),
  songTitle: z.string(),
});

// @FollowsBlueprint core-message-selection
export function selectSongSaveRefusal(error: unknown): SongSaveRefusal {
  if (error instanceof ChangeSetAsideError) return NO_SAVE_REFUSAL;
  if (!(error instanceof ApiError)) return GENERIC_REFUSAL;
  const taken = deezerTrackTakenBodySchema.safeParse(error.body);
  if (!taken.success) return GENERIC_REFUSAL;
  return {
    isGenericFailureShown: false,
    takenTrack: { songId: taken.data.songId, songTitle: taken.data.songTitle },
  };
}

export function selectLastSongWriteFailure(
  hasLastWriteFailed: boolean,
  lastWriteError: unknown,
): SongSaveRefusal {
  return hasLastWriteFailed ? selectSongSaveRefusal(lastWriteError) : NO_SAVE_REFUSAL;
}
