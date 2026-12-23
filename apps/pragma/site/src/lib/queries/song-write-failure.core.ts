/** @Feature songs */

import type { MutationStatus } from '@tanstack/react-query';
import { z } from 'zod';
import { ChangeSetAsideError } from '../change-set-aside.utils';

interface SongWrite {
  readonly variables: unknown;
  readonly status: MutationStatus;
  readonly error?: unknown;
}

function hasFailed({ status, error }: SongWrite): boolean {
  return status === 'error' && !(error instanceof ChangeSetAsideError);
}

const songWriteVariablesSchema = z.object({ id: z.string() });

function readSongId(variables: unknown): string | null {
  const namedSong = songWriteVariablesSchema.safeParse(variables);
  return namedSong.success ? namedSong.data.id : null;
}

// @FollowsBlueprint core-view-projection
export function didLastSongWriteFail(songWrites: readonly SongWrite[], songId: string): boolean {
  let hasLastFailed = false;
  for (const songWrite of songWrites) {
    if (readSongId(songWrite.variables) !== songId) continue;
    hasLastFailed = hasFailed(songWrite);
  }
  return hasLastFailed;
}

// @FollowsBlueprint core-view-projection
export function selectLastSongWriteError(
  songWrites: readonly SongWrite[],
  songId: string,
): unknown {
  let lastError: unknown = null;
  for (const songWrite of songWrites) {
    if (readSongId(songWrite.variables) !== songId) continue;
    lastError = songWrite.error ?? null;
  }
  return lastError;
}

// @FollowsBlueprint core-view-projection
export function selectSongThatLostItsLastWrite(songWrites: readonly SongWrite[]): string | null {
  const lastFailureBySong = new Map<string, boolean>();
  for (const songWrite of songWrites) {
    const songId = readSongId(songWrite.variables);
    if (songId === null) continue;
    lastFailureBySong.set(songId, hasFailed(songWrite));
  }
  let songThatFailed: string | null = null;
  for (const [songId, isFailed] of lastFailureBySong) {
    if (isFailed) songThatFailed = songId;
  }
  return songThatFailed;
}
