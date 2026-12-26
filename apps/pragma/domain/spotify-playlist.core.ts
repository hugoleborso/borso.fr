import { selectResolvableIsrc } from './isrc.core';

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
  if (!URL.canParse(link)) return null;
  const address = new URL(link);
  if (address.host !== SPOTIFY_HOST) return null;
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

export interface SpotifyCheckedSong extends SpotifyExportableSong {
  readonly id: string;
  readonly isrcs: readonly string[];
  readonly spotifyCheckedAt: Date | string | null;
}

function isOffSpotify(song: SpotifyCheckedSong): boolean {
  if (selectSpotifyTrackId(song) !== null) return false;
  return song.spotifyCheckedAt !== null || selectResolvableIsrc(song.isrcs) === null;
}

// @FollowsBlueprint domain-shared-selection
export function listSongsOffSpotify<Song extends SpotifyCheckedSong>(
  entries: readonly { readonly songId: string }[],
  songs: readonly Song[],
): Song[] {
  const songsById = new Map(songs.map((song) => [song.id, song]));
  const songIds = [...new Set(entries.map((entry) => entry.songId))];
  return songIds.flatMap((songId) => {
    const song = songsById.get(songId);
    return song !== undefined && isOffSpotify(song) ? [song] : [];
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
