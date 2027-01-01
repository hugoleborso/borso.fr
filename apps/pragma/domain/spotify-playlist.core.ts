import { parseAddress } from './band-link.core';
import { selectResolvableIsrc } from './isrc.core';
import type { SourceTrack } from './source-track.core';

export interface SetlistSpotifyPlaylist {
  readonly id: string;
  readonly accountId: string;
  readonly exportedAt: string;
}

export interface StoredSpotifyPlaylist {
  readonly id: string | null;
  readonly accountId: string | null;
  readonly exportedAt: Date | null;
}

// @FollowsBlueprint core-projection
export function resolveSetlistSpotifyPlaylist(
  stored: StoredSpotifyPlaylist,
): SetlistSpotifyPlaylist | null {
  const { id, accountId, exportedAt } = stored;
  if (id === null || accountId === null || exportedAt === null) return null;
  return { id, accountId, exportedAt: exportedAt.toISOString() };
}

const SPOTIFY_HOST = 'open.spotify.com';
const TRACK_PATH_PATTERN = /^\/(?:intl-[A-Za-z-]+\/)?track\/([A-Za-z0-9]+)\/?$/;

function readPastedTrackId(link: string): string | null {
  const address = parseAddress(link);
  if (address?.host !== SPOTIFY_HOST) return null;
  return TRACK_PATH_PATTERN.exec(address.pathname)?.[1] ?? null;
}

export interface SpotifyExportableSong {
  readonly spotifyTrackId: string | null;
  readonly links: readonly { readonly url: string; readonly provider: string }[];
}

/**
 * @FollowsBlueprint domain-shared-selection
 * @DependsOnExternal spotify
 */
export function selectSpotifyTrackId(song: SpotifyExportableSong): string | null {
  if (song.spotifyTrackId !== null) return song.spotifyTrackId;
  for (const link of song.links) {
    const pastedTrackId = link.provider === 'spotify' ? readPastedTrackId(link.url) : null;
    if (pastedTrackId !== null) return pastedTrackId;
  }
  return null;
}

interface SourcedSong extends SpotifyExportableSong {
  readonly sourceTracks: readonly SourceTrack[];
}

/**
 * @FollowsBlueprint domain-shared-selection
 * @DependsOnExternal spotify
 */
export function listSpotifyTrackIds(song: SourcedSong): string[] {
  const trackIds =
    song.sourceTracks.length === 0
      ? [selectSpotifyTrackId(song)]
      : song.sourceTracks.map((track) => track.spotifyTrackId);
  return trackIds.filter((trackId) => trackId !== null);
}

export interface SpotifyCheckedSong extends SourcedSong {
  readonly id: string;
  readonly title: string;
  readonly isrcs: readonly string[];
  readonly spotifyCheckedAt: Date | string | null;
}

export interface OffSpotifyTrack {
  readonly key: string;
  readonly songId: string;
  readonly songTitle: string;
  readonly trackTitle: string | null;
}

function isOffSpotify(
  trackId: string | null,
  asked: Pick<SpotifyCheckedSong, 'isrcs' | 'spotifyCheckedAt'>,
): boolean {
  if (trackId !== null) return false;
  return asked.spotifyCheckedAt !== null || selectResolvableIsrc(asked.isrcs) === null;
}

function listTracksOffSpotifyOfSong(song: SpotifyCheckedSong): OffSpotifyTrack[] {
  const named = { songId: song.id, songTitle: song.title };
  if (song.sourceTracks.length === 0) {
    const isSongOff = isOffSpotify(selectSpotifyTrackId(song), song);
    return isSongOff ? [{ key: song.id, ...named, trackTitle: null }] : [];
  }
  return song.sourceTracks
    .filter((track) => isOffSpotify(track.spotifyTrackId, track))
    .map((track) => ({
      key: `${song.id}:${track.deezerTrackId}`,
      ...named,
      trackTitle: track.title,
    }));
}

// @FollowsBlueprint domain-shared-selection
export function listTracksOffSpotify(
  entries: readonly { readonly songId: string }[],
  songs: readonly SpotifyCheckedSong[],
): OffSpotifyTrack[] {
  const songsById = new Map(songs.map((song) => [song.id, song]));
  const songIds = [...new Set(entries.map((entry) => entry.songId))];
  return songIds.flatMap((songId) => {
    const song = songsById.get(songId);
    return song === undefined ? [] : listTracksOffSpotifyOfSong(song);
  });
}

export type PlaylistAction = 'create' | 'update';

// @FollowsBlueprint core-decision
export function selectPlaylistAction(
  playlist: Pick<SetlistSpotifyPlaylist, 'accountId'> | null,
  connection: { readonly accountId: string | null },
): PlaylistAction {
  return playlist !== null && playlist.accountId === connection.accountId ? 'update' : 'create';
}
