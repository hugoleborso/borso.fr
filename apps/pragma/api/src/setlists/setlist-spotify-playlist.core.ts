import {
  listTracksOffSpotify,
  selectSpotifyTrackId,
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
  songs: readonly Omit<SpotifyCheckedSong, 'sourceTracks'>[],
): PlaylistContent {
  const trackIdsBySongId = new Map(songs.map((song) => [song.id, selectSpotifyTrackId(song)]));
  const songsAsOwnTracks = songs.map((song) => ({ ...song, sourceTracks: [] }));
  return {
    trackUris: entries.flatMap(({ songId }) => {
      const trackId = trackIdsBySongId.get(songId) ?? null;
      return trackId === null ? [] : [`spotify:track:${trackId}`];
    }),
    missingCount: listTracksOffSpotify(entries, songsAsOwnTracks).length,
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
export function listAnsweredSongs(
  songs: readonly {
    readonly id: string;
    readonly spotifyTrackId: string | null;
    readonly spotifyCheckedAt: Date | null;
  }[],
): AnsweredSong[] {
  return songs.flatMap(({ id, spotifyTrackId, spotifyCheckedAt }) =>
    spotifyCheckedAt === null ? [] : [{ id, spotifyTrackId, spotifyCheckedAt }],
  );
}
