import { SONG_TEXT_FIELD_MAX_LENGTH } from './input-limits.core';

export const SOURCE_TRACKS_MAX = 12;

export interface SourceTrack {
  readonly deezerTrackId: string;
  readonly deezerAlbumId: string | null;
  readonly title: string;
  readonly artist: string;
  readonly durationSeconds: number | null;
  readonly isrcs: readonly string[];
  readonly spotifyTrackId: string | null;
  readonly spotifyCheckedAt: string | null;
}

export type SourceTrackInput = Omit<SourceTrack, 'spotifyTrackId' | 'spotifyCheckedAt'>;

// @FollowsBlueprint core-projection
export function nameTrackVersion(title: string, version: string | null): string {
  if (version === null || title.includes(version)) return title;
  const named = `${title} ${version}`;
  return named.length > SONG_TEXT_FIELD_MAX_LENGTH ? title : named;
}

type TimedTrack = Pick<SourceTrack, 'durationSeconds'>;

// @FollowsBlueprint core-decision
export function sumSourceDurations(tracks: readonly TimedTrack[]): number | null {
  const knownDurations = tracks.flatMap(({ durationSeconds }) =>
    durationSeconds === null ? [] : [durationSeconds],
  );
  if (knownDurations.length === 0) return null;
  return knownDurations.reduce((total, duration) => total + duration, 0);
}

// @FollowsBlueprint core-decision
export function resolveEstimatedDuration(
  typedSeconds: number | null,
  tracks: readonly TimedTrack[],
): number | null {
  return typedSeconds ?? sumSourceDurations(tracks);
}

// @FollowsBlueprint core-decision
export function isDurationTyped(
  durationSeconds: number | null,
  tracks: readonly TimedTrack[],
): boolean {
  if (durationSeconds === null || tracks.length === 0) return false;
  return durationSeconds !== sumSourceDurations(tracks);
}

// @FollowsBlueprint core-decision
export function isSaveMergedWithStoredTracks(save: {
  readonly durationSeconds?: number | null | undefined;
  readonly sourceTracks?: readonly unknown[] | undefined;
}): boolean {
  return save.sourceTracks !== undefined || save.durationSeconds === null;
}

interface TimedSong {
  readonly durationSeconds: number | null;
  readonly sourceTracks: readonly SourceTrack[];
}

const SONG_WITHOUT_DURATION: TimedSong = { durationSeconds: null, sourceTracks: [] };

function isStoredDurationKept(
  stored: TimedSong,
  writtenTracks: readonly SourceTrackInput[],
): boolean {
  const isNeverSourced = stored.sourceTracks.length === 0 && writtenTracks.length === 0;
  return isNeverSourced || isDurationTyped(stored.durationSeconds, stored.sourceTracks);
}

// @FollowsBlueprint core-decision
export function resolveSavedDuration(
  written: {
    readonly durationSeconds?: number | null | undefined;
    readonly sourceTracks: readonly SourceTrackInput[];
  },
  stored: TimedSong = SONG_WITHOUT_DURATION,
): number | null {
  const keptSeconds = isStoredDurationKept(stored, written.sourceTracks)
    ? stored.durationSeconds
    : null;
  const typedSeconds =
    written.durationSeconds === undefined ? keptSeconds : written.durationSeconds;
  return resolveEstimatedDuration(typedSeconds, written.sourceTracks);
}

export type CoverShape = 'one' | 'halves' | 'tall-and-quarters' | 'grid';

export type CoverTile = Pick<SourceTrack, 'deezerTrackId' | 'deezerAlbumId' | 'title'>;

export interface CoverTiles {
  readonly shape: CoverShape;
  readonly tiles: readonly CoverTile[];
  readonly hiddenCount: number;
}

const GRID_TILES = 4;
const TILES_BESIDE_THE_COUNT = GRID_TILES - 1;

const SHAPE_BY_TRACK_COUNT: readonly CoverShape[] = ['one', 'one', 'halves', 'tall-and-quarters'];

// @FollowsBlueprint core-projection
export function projectCoverTiles(tracks: readonly CoverTile[]): CoverTiles {
  const shownCount = tracks.length > GRID_TILES ? TILES_BESIDE_THE_COUNT : tracks.length;
  return {
    shape: SHAPE_BY_TRACK_COUNT[tracks.length] ?? 'grid',
    tiles: tracks
      .slice(0, shownCount)
      .map(({ deezerTrackId, deezerAlbumId, title }) => ({ deezerTrackId, deezerAlbumId, title })),
    hiddenCount: tracks.length - shownCount,
  };
}

// @FollowsBlueprint core-decision
export function hasBothTrackKinds(song: {
  readonly deezerTrackId: string | null;
  readonly sourceTracks: readonly unknown[];
}): boolean {
  return song.deezerTrackId !== null && song.sourceTracks.length > 0;
}

// @FollowsBlueprint core-decision
export function hasRepeatedTrack(tracks: readonly Pick<SourceTrack, 'deezerTrackId'>[]): boolean {
  return new Set(tracks.map((track) => track.deezerTrackId)).size < tracks.length;
}

// @FollowsBlueprint core-projection
export function withoutSpotifyAnswers(tracks: readonly SourceTrackInput[]): SourceTrack[] {
  return tracks.map((track) => ({ ...track, spotifyTrackId: null, spotifyCheckedAt: null }));
}

// @FollowsBlueprint core-decision
export function hasSameIsrcs(stored: readonly string[], other: readonly string[]): boolean {
  return stored.length === other.length && stored.every((isrc, index) => isrc === other[index]);
}

// @FollowsBlueprint core-decision
export function keepSpotifyAnswers(
  storedTracks: readonly SourceTrack[],
  writtenTracks: readonly SourceTrackInput[],
): SourceTrack[] {
  const storedById = new Map(storedTracks.map((track) => [track.deezerTrackId, track]));
  return writtenTracks.map((written) => {
    const stored = storedById.get(written.deezerTrackId);
    const isAnswerKept = stored !== undefined && hasSameIsrcs(stored.isrcs, written.isrcs);
    return {
      ...written,
      spotifyTrackId: isAnswerKept ? stored.spotifyTrackId : null,
      spotifyCheckedAt: isAnswerKept ? stored.spotifyCheckedAt : null,
    };
  });
}
