import { selectResolvableIsrc } from '@domain/isrc.core';
import { hasSameIsrcs, type SourceTrack } from '@domain/source-track.core';
import type { SpotifyLookup } from './spotify.core';

export const LOOKUP_PASS_BUDGET_MILLISECONDS = 10_000;
export const LOOKUPS_AT_A_TIME = 4;

interface LookupCandidate {
  readonly deezerTrackId: string | null;
  readonly isrcs: readonly string[];
  readonly spotifyTrackId: string | null;
  readonly spotifyCheckedAt: Date | string | null;
}

interface LookupSong extends LookupCandidate {
  readonly id: string;
  readonly sourceTracks: readonly SourceTrack[];
}

export interface LookupTarget {
  readonly songId: string;
  readonly askedDeezerTrackId: string | null;
  readonly isrcs: readonly string[];
  readonly isSourceTrack: boolean;
}

function isStillToAsk(track: LookupCandidate): boolean {
  if (track.spotifyTrackId !== null || track.spotifyCheckedAt !== null) return false;
  return selectResolvableIsrc(track.isrcs) !== null;
}

function listTargetsOfSong(song: LookupSong): LookupTarget[] {
  const isSourceTrack = song.sourceTracks.length > 0;
  const tracks: readonly LookupCandidate[] = isSourceTrack ? song.sourceTracks : [song];
  return tracks.filter(isStillToAsk).map((track) => ({
    songId: song.id,
    askedDeezerTrackId: track.deezerTrackId,
    isrcs: track.isrcs,
    isSourceTrack,
  }));
}

// @FollowsBlueprint core-decision
export function listLookupTargets(
  songs: readonly LookupSong[],
  firstSongIds: readonly string[],
): LookupTarget[] {
  const askedFirst = new Set(firstSongIds);
  const targets = songs.flatMap(listTargetsOfSong);
  return [
    ...targets.filter((target) => askedFirst.has(target.songId)),
    ...targets.filter((target) => !askedFirst.has(target.songId)),
  ];
}

export interface SourceTrackAnswer {
  readonly deezerTrackId: string | null;
  readonly isrcs: readonly string[];
  readonly spotifyTrackId: string | null;
  readonly checkedAt: Date;
}

// @FollowsBlueprint core-decision
export function applySourceTrackAnswer(
  tracks: readonly SourceTrack[],
  answer: SourceTrackAnswer,
): SourceTrack[] | null {
  const isAnswered = (track: SourceTrack) =>
    track.deezerTrackId === answer.deezerTrackId &&
    isStillToAsk(track) &&
    hasSameIsrcs(track.isrcs, answer.isrcs);
  if (!tracks.some(isAnswered)) return null;
  return tracks.map((track) =>
    isAnswered(track)
      ? {
          ...track,
          spotifyTrackId: answer.spotifyTrackId,
          spotifyCheckedAt: answer.checkedAt.toISOString(),
        }
      : track,
  );
}

export interface AnsweredSong {
  readonly id: string;
  readonly spotifyTrackId: string | null;
  readonly spotifyCheckedAt: Date | null;
  readonly sourceTracks: readonly SourceTrack[];
}

export interface LookupPassProgress {
  readonly lookups: readonly SpotifyLookup[];
  readonly elapsedMilliseconds: number;
}

// @FollowsBlueprint core-decision
export function selectNextBatch<Target>(
  queue: readonly Target[],
  progress: LookupPassProgress,
): readonly Target[] {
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
