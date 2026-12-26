import type { z } from 'zod';
import { DEFAULT_SONG_ORIGIN } from '@domain/song-origin.core';
import type { ExternalSongHit } from './deezer.core';
import type { songCreateInputSchema } from './songs.schema';

const SUGGESTED_SONG_STATUS = 'idea';

// @FollowsBlueprint core-projection
export function suggestedSongInput(track: ExternalSongHit): z.infer<typeof songCreateInputSchema> {
  return {
    title: track.title,
    artist: track.artist,
    status: SUGGESTED_SONG_STATUS,
    origin: DEFAULT_SONG_ORIGIN,
    links: [],
    charts: [],
    tonalityStart: null,
    tonalityEnd: null,
    defaultLineup: {},
    baseEnergy: null,
    deezerTrackId: track.deezerTrackId,
    deezerAlbumId: track.deezerAlbumId,
    spotifyTrackId: null,
    album: track.album,
    durationSeconds: track.durationSeconds,
    isrcs: [...track.isrcs],
    tags: [],
    sourceTracks: [],
    structureNotes: '',
    gimmickNotes: '',
    notes: '',
  };
}
