import type { SeenOf } from '../band/refused-changes.core';
import { normalizeLineup } from '@domain/lineup.core';
import { DEFAULT_SONG_ORIGIN } from '@domain/song-origin.core';
import {
  keepSpotifyAnswers,
  resolveSavedDuration,
  withoutSpotifyAnswers,
} from '@domain/source-track.core';
import type { InferResponseType } from 'hono/client';
import type { api } from '../api.client';

type SongsListResponse = InferResponseType<typeof api.api.songs.$get>;
type SongRow = SongsListResponse['songs'][number];
type SongCreateVariables = Parameters<typeof api.api.songs.$post>[0]['json'];
type SongUpdateVariables = { id: string } & Parameters<
  (typeof api.api.songs)[':id']['$put']
>[0]['json'];

const NEW_SONG_DEFAULTS: Pick<
  SongRow,
  | 'artist'
  | 'origin'
  | 'links'
  | 'charts'
  | 'tonalityStart'
  | 'tonalityEnd'
  | 'defaultLineup'
  | 'baseEnergy'
  | 'deezerTrackId'
  | 'deezerAlbumId'
  | 'spotifyTrackId'
  | 'spotifyCheckedAt'
  | 'album'
  | 'durationSeconds'
  | 'isrcs'
  | 'tags'
  | 'structureNotes'
  | 'gimmickNotes'
  | 'notes'
> = {
  artist: '',
  origin: DEFAULT_SONG_ORIGIN,
  links: [],
  charts: [],
  tonalityStart: null,
  tonalityEnd: null,
  defaultLineup: {},
  baseEnergy: null,
  deezerTrackId: null,
  deezerAlbumId: null,
  spotifyTrackId: null,
  spotifyCheckedAt: null,
  album: null,
  durationSeconds: null,
  isrcs: [],
  tags: [],
  structureNotes: '',
  gimmickNotes: '',
  notes: '',
};

function normaliseLinks(links: SongCreateVariables['links']): SongRow['links'] {
  if (links === undefined) return [];
  return links.map((link) => ({
    url: link.url,
    provider: link.provider,
    comment: link.comment ?? '',
  }));
}

function normaliseLineup(lineup: SongCreateVariables['defaultLineup']): SongRow['defaultLineup'] {
  if (lineup === undefined) return {};
  return normalizeLineup(lineup);
}

// @FollowsBlueprint core-projection
export function buildOptimisticSong(
  id: string,
  createdAt: string,
  input: SongCreateVariables,
): SongRow {
  const {
    links: inputLinks,
    defaultLineup: inputLineup,
    sourceTracks: inputTracks = [],
    ...rest
  } = input;
  return {
    ...NEW_SONG_DEFAULTS,
    ...rest,
    links: normaliseLinks(inputLinks),
    defaultLineup: normaliseLineup(inputLineup),
    sourceTracks: withoutSpotifyAnswers(inputTracks),
    durationSeconds: resolveSavedDuration({ ...rest, sourceTracks: inputTracks }),
    id,
    createdAt,
  };
}

// @FollowsBlueprint core-projection
export function mergeSongUpdate(existing: SongRow, patch: SongPatch): SongRow {
  const {
    links: patchLinks,
    defaultLineup: patchLineup,
    sourceTracks: patchTracks,
    ...rest
  } = patch;
  const merged: SongRow = { ...existing, ...rest };
  if (patchLinks !== undefined) merged.links = normaliseLinks(patchLinks);
  if (patchLineup !== undefined) merged.defaultLineup = normaliseLineup(patchLineup);
  if (patchTracks !== undefined)
    merged.sourceTracks = keepSpotifyAnswers(existing.sourceTracks, patchTracks);
  merged.durationSeconds = resolveSavedDuration(
    { durationSeconds: patch.durationSeconds, sourceTracks: merged.sourceTracks },
    existing,
  );
  return merged;
}

type SongPatch = Omit<SongUpdateVariables, 'id' | 'seen' | 'sourceTracksSeen'>;

type SeenOfSong = Pick<SongUpdateVariables, 'seen' | 'sourceTracksSeen'>;

export type SongSeen =
  | { readonly seen: 'as-shown'; readonly sourceTracksSeen?: undefined }
  | {
      readonly seen: SeenOf<Omit<SongPatch, 'sourceTracks'>>;
      readonly sourceTracksSeen: string[];
    };

export type SongUpdateInput = SongPatch & { readonly seen: SeenOfSong };

// @FollowsBlueprint core-projection
export function nameSongHeld(patch: object, held: Partial<SongRow> = {}): SeenOfSong {
  const heldRow: Record<string, unknown> = held;
  const heldValues = Object.fromEntries(
    Object.keys(patch).flatMap((field) =>
      field === 'sourceTracks' || !Object.hasOwn(heldRow, field) ? [] : [[field, heldRow[field]]],
    ),
  );
  const heldTrackIds = held.sourceTracks?.map((track) => track.deezerTrackId);
  const isListChanged = Reflect.get(patch, 'sourceTracks') !== undefined;
  return { seen: heldValues, ...(isListChanged ? { sourceTracksSeen: heldTrackIds } : {}) };
}

// @FollowsBlueprint core-projection
export function describeSongUpdate(
  patch: SongPatch,
  shown: SongSeen,
  held: Partial<SongRow> = {},
): SongUpdateInput {
  const { seen, sourceTracksSeen } = shown.seen === 'as-shown' ? nameSongHeld(patch, held) : shown;
  const isListChanged = patch.sourceTracks !== undefined;
  return {
    ...patch,
    seen: {
      seen,
      ...(isListChanged ? { sourceTracksSeen } : {}),
    },
  };
}

export interface PreviewReach {
  readonly isEnabled: boolean;
  readonly isOnServer: boolean;
  readonly isOnline: boolean;
}

export function canAskSongPreview({ isEnabled, isOnServer, isOnline }: PreviewReach): boolean {
  return isEnabled && isOnServer && isOnline;
}
