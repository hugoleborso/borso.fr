import { withoutSpotifyAnswers } from '@domain/source-track.core';
import type { z } from 'zod';
import { resolveSavedDuration } from './song-source-tracks.core';
import type { SongInsertShape } from './song-row.repository';
import type { songCreateInputSchema } from './songs.schema';
import type { DatedSpotifyTrack } from './spotify.core';

type SongCreateInput = z.infer<typeof songCreateInputSchema>;

// @FollowsBlueprint core-projection
export function valuesFromCreate(
  input: SongCreateInput & Pick<DatedSpotifyTrack, 'spotifyCheckedAt'>,
): SongInsertShape {
  return {
    id: input.id,
    title: input.title,
    artist: input.artist,
    status: input.status,
    origin: input.origin,
    links: input.links,
    charts: input.charts,
    tonalityStart: input.tonalityStart,
    tonalityEnd: input.tonalityEnd,
    defaultLineup: input.defaultLineup,
    baseEnergy: input.baseEnergy,
    deezerTrackId: input.deezerTrackId,
    deezerAlbumId: input.deezerAlbumId,
    spotifyTrackId: input.spotifyTrackId,
    spotifyCheckedAt: input.spotifyCheckedAt ?? null,
    album: input.album,
    durationSeconds: resolveSavedDuration(input),
    isrcs: input.isrcs,
    tags: input.tags,
    sourceTracks: withoutSpotifyAnswers(input.sourceTracks),
    structureNotes: input.structureNotes,
    gimmickNotes: input.gimmickNotes,
    notes: input.notes,
  };
}
