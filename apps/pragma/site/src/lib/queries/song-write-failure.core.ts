/** @Feature songs */

import { z } from 'zod';

interface SongWrite {
  readonly variables: unknown;
  readonly error?: unknown;
}

const songWriteVariablesSchema = z.object({ id: z.string() });

function readSongId(variables: unknown): string | null {
  const namedSong = songWriteVariablesSchema.safeParse(variables);
  return namedSong.success ? namedSong.data.id : null;
}

// @FollowsBlueprint core-view-projection
export function selectLastSongWriteError(
  songWrites: readonly SongWrite[],
  songId: string,
): unknown {
  const lastWrite = songWrites.findLast(({ variables }) => readSongId(variables) === songId);
  return lastWrite?.error ?? null;
}
