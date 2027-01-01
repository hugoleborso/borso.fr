/** @Feature songs */

import {
  nameTrackVersion,
  resolveEstimatedDuration,
  SOURCE_TRACKS_MAX,
  type SourceTrackInput,
} from '@domain/source-track.core';

export interface SourceTracksDraft {
  readonly sourceTracks: readonly SourceTrackInput[];
  readonly durationSeconds: number | null;
  readonly isDurationTyped: boolean;
}

export interface PickedTrack extends SourceTrackInput {
  readonly titleVersion: string | null;
}

export type SavedSourceTrack = Omit<SourceTrackInput, 'isrcs'> & { isrcs: string[] };

export const NO_SOURCE_TRACKS: SourceTracksDraft = {
  sourceTracks: [],
  durationSeconds: null,
  isDurationTyped: false,
};

function withTracks(
  draft: SourceTracksDraft,
  sourceTracks: readonly SourceTrackInput[],
): SourceTracksDraft {
  const typedSeconds = draft.isDurationTyped ? draft.durationSeconds : null;
  return {
    sourceTracks,
    durationSeconds: resolveEstimatedDuration(typedSeconds, sourceTracks),
    isDurationTyped: draft.isDurationTyped,
  };
}

// @FollowsBlueprint core-projection
export function listSavedSourceTracks(tracks: readonly SourceTrackInput[]): SavedSourceTrack[] {
  return tracks.map((track) => ({ ...track, isrcs: [...track.isrcs] }));
}

export function isSourceTrackListFull(tracks: readonly SourceTrackInput[]): boolean {
  return tracks.length >= SOURCE_TRACKS_MAX;
}

// @FollowsBlueprint core-view-projection
export function addTrack(draft: SourceTracksDraft, picked: PickedTrack): SourceTracksDraft {
  const { sourceTracks } = draft;
  const isHeld = sourceTracks.some((track) => track.deezerTrackId === picked.deezerTrackId);
  if (isHeld || isSourceTrackListFull(sourceTracks)) return draft;
  const { deezerTrackId, deezerAlbumId, artist, durationSeconds, isrcs } = picked;
  const title = nameTrackVersion(picked.title, picked.titleVersion);
  const added = { deezerTrackId, deezerAlbumId, title, artist, durationSeconds, isrcs };
  return withTracks(draft, [...sourceTracks, added]);
}

// @FollowsBlueprint core-view-projection
export function removeTrack(draft: SourceTracksDraft, deezerTrackId: string): SourceTracksDraft {
  return withTracks(
    draft,
    draft.sourceTracks.filter((track) => track.deezerTrackId !== deezerTrackId),
  );
}

// @FollowsBlueprint core-view-projection
export function orderTracks(
  draft: SourceTracksDraft,
  orderedTrackIds: readonly string[],
): SourceTracksDraft {
  const rankById = new Map(orderedTrackIds.map((id, rank) => [id, rank]));
  const rankOf = (track: SourceTrackInput): number =>
    rankById.get(track.deezerTrackId) ?? orderedTrackIds.length;
  return withTracks(
    draft,
    [...draft.sourceTracks].sort((left, right) => rankOf(left) - rankOf(right)),
  );
}

// @FollowsBlueprint core-view-projection
export function typeDuration(
  draft: SourceTracksDraft,
  typedSeconds: number | null,
): SourceTracksDraft {
  return withTracks(
    { ...draft, durationSeconds: typedSeconds, isDurationTyped: typedSeconds !== null },
    draft.sourceTracks,
  );
}

export function isDurationAsked(draft: SourceTracksDraft): boolean {
  return draft.sourceTracks.length > 0 || draft.isDurationTyped;
}
