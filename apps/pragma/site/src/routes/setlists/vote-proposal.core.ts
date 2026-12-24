/** @Feature setlist-voting */

import { TARGET_SONG_COUNT_MAX, TARGET_SONG_COUNT_MIN } from '@domain/setlist-vote.core';

export function readTargetSongCount(typed: string, fallback: number): number {
  const typedCount = Number.parseInt(typed, 10);
  if (Number.isNaN(typedCount)) return fallback;
  return Math.min(Math.max(typedCount, TARGET_SONG_COUNT_MIN), TARGET_SONG_COUNT_MAX);
}
