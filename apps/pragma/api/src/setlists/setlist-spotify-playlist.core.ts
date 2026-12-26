import {
  listSpotifyTrackIds,
  listTracksOffSpotify,
  type SpotifyCheckedSong,
} from '@domain/spotify-playlist.core';
import type { AnsweredSong } from '../songs/spotify-lookup-pass.core';

export const PLAYLIST_ITEMS_AT_A_TIME = 100;

export interface PlaylistContent {
  readonly trackUris: readonly string[];
  readonly missingCount: number;
}

/**
 * @FollowsBlueprint core-projection
 * @DependsOnExternal spotify
 */
export function projectPlaylistContent(
  entries: readonly { readonly songId: string }[],
  songs: readonly SpotifyCheckedSong[],
): PlaylistContent {
  const trackIdsBySongId = new Map(songs.map((song) => [song.id, listSpotifyTrackIds(song)]));
  return {
    trackUris: entries
      .flatMap(({ songId }) => trackIdsBySongId.get(songId) ?? [])
      .map((trackId) => `spotify:track:${trackId}`),
    missingCount: listTracksOffSpotify(entries, songs).length,
  };
}

// @FollowsBlueprint core-projection
export function chunkTrackUris(trackUris: readonly string[]): string[][] {
  const chunkCount = Math.ceil(trackUris.length / PLAYLIST_ITEMS_AT_A_TIME);
  return Array.from({ length: chunkCount }, (_, index) =>
    trackUris.slice(index * PLAYLIST_ITEMS_AT_A_TIME, (index + 1) * PLAYLIST_ITEMS_AT_A_TIME),
  );
}

// @FollowsBlueprint core-projection
export function listAnsweredSongs(songs: readonly AnsweredSong[]): AnsweredSong[] {
  return songs
    .filter((song) => [song, ...song.sourceTracks].some((track) => track.spotifyCheckedAt !== null))
    .map(({ id, spotifyTrackId, spotifyCheckedAt, sourceTracks }) => ({
      id,
      spotifyTrackId,
      spotifyCheckedAt,
      sourceTracks,
    }));
}
