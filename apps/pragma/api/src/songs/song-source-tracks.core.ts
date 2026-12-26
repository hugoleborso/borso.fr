import {
  isDurationTyped,
  resolveEstimatedDuration,
  type SourceTrack,
  type SourceTrackInput,
} from '@domain/source-track.core';

interface NoOwnTrack {
  readonly deezerTrackId: null;
  readonly deezerAlbumId: null;
  readonly album: null;
  readonly isrcs: string[];
  readonly spotifyTrackId: null;
  readonly spotifyCheckedAt: null;
}

const NO_OWN_TRACK: NoOwnTrack = {
  deezerTrackId: null,
  deezerAlbumId: null,
  album: null,
  isrcs: [],
  spotifyTrackId: null,
  spotifyCheckedAt: null,
};

interface SourcedSave {
  readonly sourceTracks?: readonly SourceTrackInput[] | undefined;
}

// @FollowsBlueprint core-projection
export function clearOwnTrackOfSourcedSave<Save extends SourcedSave>(
  save: Save,
): Save | (Save & NoOwnTrack) {
  const isSourced = save.sourceTracks !== undefined && save.sourceTracks.length > 0;
  return isSourced ? { ...save, ...NO_OWN_TRACK } : save;
}

const OWN_TRACK_FIELDS = [
  'deezerTrackId',
  'deezerAlbumId',
  'album',
  'isrcs',
  'spotifyTrackId',
] as const;

type OwnTrackSave = SourcedSave &
  Readonly<
    Partial<
      Record<(typeof OWN_TRACK_FIELDS)[number], string | readonly string[] | null | undefined>
    >
  >;

// @FollowsBlueprint core-decision
export function isOwnTrackOnlySave(save: OwnTrackSave): boolean {
  if (save.sourceTracks !== undefined) return false;
  return OWN_TRACK_FIELDS.some((field) => (save[field] ?? '').length > 0);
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
