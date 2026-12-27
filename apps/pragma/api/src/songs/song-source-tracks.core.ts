import { compareOrderChanges, isSameOrder, mergeOrder } from '@domain/setlist-order.core';
import {
  SOURCE_TRACKS_MAX,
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

interface TracksConflict {
  readonly kind: 'conflict';
}

interface MergedTracks {
  readonly kind: 'merged';
  readonly tracks: readonly SourceTrackInput[];
  readonly isMerged: boolean;
}

export type SourceTracksMerge =
  | (Omit<MergedTracks, 'tracks'> & { readonly tracks: MergedTracks['tracks'] | undefined })
  | TracksConflict;

const CONFLICT: TracksConflict = { kind: 'conflict' };

function mergeTrackOrders(
  seenIds: readonly string[],
  storedIds: readonly string[],
  writtenIds: readonly string[],
): string[] | null {
  const orderChange = compareOrderChanges(seenIds, storedIds, writtenIds);
  if (orderChange === 'conflict') return null;
  const seen = new Set(seenIds);
  const stored = new Set(storedIds);
  const written = new Set(writtenIds);
  const writtenKept = writtenIds.filter((id) => !seen.has(id) || stored.has(id));
  const storedKept = storedIds.filter((id) => !seen.has(id) || written.has(id));
  const [leading, following] =
    orderChange === 'requested' ? [writtenKept, storedKept] : [storedKept, writtenKept];
  return mergeOrder([...following, ...leading], leading);
}

// @FollowsBlueprint core-decision
export function mergeSourceTracks(
  seenIds: readonly string[],
  stored: readonly SourceTrackInput[],
  written: readonly SourceTrackInput[],
): MergedTracks | TracksConflict {
  const storedIds = stored.map((track) => track.deezerTrackId);
  const mergedIds = mergeTrackOrders(
    seenIds,
    storedIds,
    written.map((track) => track.deezerTrackId),
  );
  if (mergedIds === null || mergedIds.length > SOURCE_TRACKS_MAX) return CONFLICT;
  const writtenIds = new Set(written.map((track) => track.deezerTrackId));
  const tracks = [...written, ...stored.filter((track) => !writtenIds.has(track.deezerTrackId))];
  return {
    kind: 'merged',
    tracks: tracks
      .filter((track) => mergedIds.includes(track.deezerTrackId))
      .toSorted(
        (left, right) =>
          mergedIds.indexOf(left.deezerTrackId) - mergedIds.indexOf(right.deezerTrackId),
      ),
    isMerged: !isSameOrder(seenIds, storedIds),
  };
}

interface SeenSave extends SourcedSave {
  readonly sourceTracksSeen?: readonly string[] | undefined;
  readonly deezerTrackId?: string | null | undefined;
}

interface StoredTracks {
  readonly deezerTrackId: string | null;
  readonly sourceTracks: readonly SourceTrack[];
}

// @FollowsBlueprint core-decision
export function mergeSavedSourceTracks(save: SeenSave, stored: StoredTracks): SourceTracksMerge {
  const { sourceTracks: written, sourceTracksSeen: seenIds } = save;
  if (written === undefined || seenIds === undefined) {
    return { kind: 'merged', tracks: written, isMerged: false };
  }
  const isOwnTrackUnseen =
    stored.deezerTrackId !== null && seenIds.length > 0 && written.length > 0;
  if (isOwnTrackUnseen) return CONFLICT;
  const merge = mergeSourceTracks(seenIds, stored.sourceTracks, written);
  if (merge.kind === 'conflict') return merge;
  const isOwnTrackNamedBesideTracks = save.deezerTrackId != null && merge.tracks.length > 0;
  return isOwnTrackNamedBesideTracks ? CONFLICT : merge;
}
