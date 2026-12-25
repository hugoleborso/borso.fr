import type { OptimisticSongAppend } from './setlists.utils';

const appendByBatchAndSong = new Map<string, OptimisticSongAppend>();

function readAppend(batchId: string, songId: string): OptimisticSongAppend {
  const key = `${batchId}:${songId}`;
  const append = appendByBatchAndSong.get(key) ?? { songId, temporaryId: crypto.randomUUID() };
  appendByBatchAndSong.set(key, append);
  return append;
}

// @FollowsBlueprint external-store-module
export function readEntryAppends(
  batchId: string,
  songIds: readonly string[],
): OptimisticSongAppend[] {
  return songIds.map((songId) => readAppend(batchId, songId));
}
