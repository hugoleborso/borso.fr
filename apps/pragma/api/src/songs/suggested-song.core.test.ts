import { describe, expect, it } from 'vitest';
import { songCreateInputSchema } from './songs.schema';
import { suggestedSongInput } from './suggested-song.core';

const TRACK = {
  deezerTrackId: '1234',
  title: 'Call Me Maybe',
  artist: 'Carly Rae Jepsen',
  album: 'Kiss',
  deezerAlbumId: '5678',
  durationSeconds: 193,
  durationLabel: '3:13',
  titleVersion: null,
  popularity: 900000,
  isExplicit: false,
  isrcs: ['USUM71116290'],
};

// @FollowsBlueprint test-pure-unit
describe('suggestedSongInput', () => {
  it('turns a suggested track into an idea of the catalogue, with nothing the band has not said', () => {
    const input = suggestedSongInput(TRACK);
    expect(input).toEqual({
      title: 'Call Me Maybe',
      artist: 'Carly Rae Jepsen',
      status: 'idea',
      origin: 'cover',
      links: [],
      charts: [],
      tonalityStart: null,
      tonalityEnd: null,
      defaultLineup: {},
      baseEnergy: null,
      deezerTrackId: '1234',
      deezerAlbumId: '5678',
      spotifyTrackId: null,
      album: 'Kiss',
      durationSeconds: 193,
      isrcs: ['USUM71116290'],
      tags: [],
      sourceTracks: [],
      structureNotes: '',
      gimmickNotes: '',
      notes: '',
    });
    expect(songCreateInputSchema.safeParse(input).success).toBe(true);
  });
});
