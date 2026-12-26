/** @Feature songs */

import { SONG_TEXT_FIELD_MAX_LENGTH } from '@domain/input-limits.core';
import type { SongStatus } from '@domain/song-status.core';
import {
  listSavedSourceTracks,
  NO_SOURCE_TRACKS,
  type SavedSourceTrack,
  type SourceTracksDraft,
} from '../../components/organisms/source-tracks-field.core';

export type NewSongStatus = SongStatus;

export interface PickedServiceTrack {
  readonly deezerTrackId: string;
  readonly title: string;
  readonly artist: string;
  readonly album: string | null;
  readonly deezerAlbumId: string | null;
  readonly durationSeconds: number | null;
  readonly isrcs: readonly string[];
}

export interface AddSongDraft extends SourceTracksDraft {
  readonly title: string;
  readonly artist: string;
  readonly status: NewSongStatus;
  readonly pickedTrack: PickedServiceTrack | null;
}

export interface NewSongPayload {
  readonly title: string;
  readonly artist: string;
  readonly status: NewSongStatus;
  readonly album?: string | null;
  readonly deezerTrackId?: string;
  readonly deezerAlbumId?: string | null;
  readonly durationSeconds?: number | null;
  readonly isrcs?: string[];
  readonly sourceTracks?: SavedSourceTrack[];
}

const DEFAULT_NEW_SONG_STATUS: NewSongStatus = 'idea';
const SERVICE_SEARCH_MIN_LENGTH = 2;

export function startAddSongDraft(title: string): AddSongDraft {
  return {
    title,
    artist: '',
    status: DEFAULT_NEW_SONG_STATUS,
    pickedTrack: null,
    ...NO_SOURCE_TRACKS,
  };
}

// @FollowsBlueprint core-view-projection
export function applyPickedTrack(draft: AddSongDraft, track: PickedServiceTrack): AddSongDraft {
  return {
    ...draft,
    ...NO_SOURCE_TRACKS,
    title: track.title,
    artist: track.artist,
    pickedTrack: track,
  };
}

// @FollowsBlueprint core-view-projection
export function applySourceTracks(draft: AddSongDraft, next: SourceTracksDraft): AddSongDraft {
  const pickedTrack = next.sourceTracks.length === 0 ? draft.pickedTrack : null;
  return { ...draft, ...next, pickedTrack };
}

export function canAddSong(draft: AddSongDraft): boolean {
  return draft.title.trim().length > 0;
}

export function shouldSearchMusicServiceFor(
  title: string,
  pickedTrack: PickedServiceTrack | null,
): boolean {
  return pickedTrack === null && title.trim().length >= SERVICE_SEARCH_MIN_LENGTH;
}

// @FollowsBlueprint core-decision
export function shouldSearchOwnTrackFor(title: string, draft: AddSongDraft): boolean {
  return draft.sourceTracks.length === 0 && shouldSearchMusicServiceFor(title, draft.pickedTrack);
}

export function buildNewSongPayload(draft: AddSongDraft): NewSongPayload {
  const named = { title: draft.title.trim(), artist: draft.artist.trim(), status: draft.status };
  const track = draft.pickedTrack;
  if (track === null) {
    const { durationSeconds, sourceTracks } = draft;
    return { ...named, durationSeconds, sourceTracks: listSavedSourceTracks(sourceTracks) };
  }
  return {
    ...named,
    album: track.album,
    deezerTrackId: track.deezerTrackId,
    deezerAlbumId: track.deezerAlbumId,
    durationSeconds: track.durationSeconds,
    isrcs: [...track.isrcs],
  };
}

export const ADD_SONG_PATH = '/catalog/add';
export const ADD_SONG_TITLE_PARAMETER = 'title';

// @FollowsBlueprint core-decision
export function buildAddSongPath(searchedTitle: string): string {
  const title = searchedTitle.trim();
  if (title.length === 0) return ADD_SONG_PATH;
  return `${ADD_SONG_PATH}?${new URLSearchParams({ [ADD_SONG_TITLE_PARAMETER]: title }).toString()}`;
}

// @FollowsBlueprint core-decision
export function readSearchedTitle(searchParams: URLSearchParams): string {
  const title = searchParams.get(ADD_SONG_TITLE_PARAMETER) ?? '';
  return title.trim().slice(0, SONG_TEXT_FIELD_MAX_LENGTH);
}
