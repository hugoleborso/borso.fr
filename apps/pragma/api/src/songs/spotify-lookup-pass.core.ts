import { selectResolvableIsrc } from '@domain/isrc.core';
import type { SpotifyLookup } from './spotify.core';

export const LOOKUP_PASS_BUDGET_MILLISECONDS = 10_000;
export const LOOKUPS_AT_A_TIME = 4;

interface LookupCandidate {
  readonly id: string;
  readonly isrcs: readonly string[];
  readonly spotifyTrackId: string | null;
  readonly spotifyCheckedAt: Date | null;
}

export function isStillToAsk(song: LookupCandidate): boolean {
  if (song.spotifyTrackId !== null || song.spotifyCheckedAt !== null) return false;
  return selectResolvableIsrc(song.isrcs) !== null;
}

// @FollowsBlueprint core-decision
export function listSongsToAsk<Song extends LookupCandidate>(
  songs: readonly Song[],
  firstSongIds: readonly string[],
): Song[] {
  const askedFirst = new Set(firstSongIds);
  const songsToAsk = songs.filter(isStillToAsk);
  return [
    ...songsToAsk.filter((song) => askedFirst.has(song.id)),
    ...songsToAsk.filter((song) => !askedFirst.has(song.id)),
  ];
}

export interface AnsweredSong {
  readonly id: string;
  readonly spotifyTrackId: string | null;
  readonly spotifyCheckedAt: Date;
}

export interface LookupPassProgress {
  readonly lookups: readonly SpotifyLookup[];
  readonly elapsedMilliseconds: number;
}

// @FollowsBlueprint core-decision
export function selectNextBatch<Song>(
  queue: readonly Song[],
  progress: LookupPassProgress,
): readonly Song[] {
  if (progress.elapsedMilliseconds >= LOOKUP_PASS_BUDGET_MILLISECONDS) return [];
  if (progress.lookups.some((lookup) => lookup.kind === 'unanswered')) return [];
  const askedCount = progress.lookups.length;
  return queue.slice(askedCount, askedCount + LOOKUPS_AT_A_TIME);
}

export interface LookupCounts {
  readonly asked: number;
  readonly found: number;
  readonly absent: number;
  readonly unanswered: number;
}

// @FollowsBlueprint core-projection
export function countLookups(lookups: readonly SpotifyLookup[]): LookupCounts {
  const countOf = (kind: SpotifyLookup['kind']) =>
    lookups.filter((lookup) => lookup.kind === kind).length;
  return {
    asked: lookups.length,
    found: countOf('found'),
    absent: countOf('absent'),
    unanswered: countOf('unanswered'),
  };
}
