import { describe, expect, it } from 'vitest';
import { valuesFromCreate } from './song-values.core';
import { songCreateInputSchema } from './songs.schema';

const CHECKED_AT = new Date('2026-12-26T10:00:00.000Z');
const SOURCE_TRACK = {
  deezerTrackId: '92719900',
  deezerAlbumId: null,
  title: 'Thunderstruck',
  artist: 'AC/DC',
  durationSeconds: 292,
  isrcs: [],
};

// @FollowsBlueprint test-pure-unit
describe('valuesFromCreate', () => {
  it('stores every field of the save as it was named', () => {
    const input = songCreateInputSchema.parse({
      id: crypto.randomUUID(),
      title: 'Get Lucky',
      status: 'idea',
      durationSeconds: 367,
      tags: ['funk'],
    });

    expect(valuesFromCreate(input)).toStrictEqual({ ...input, spotifyCheckedAt: null });
  });

  it("keeps the date of Spotify's answer", () => {
    const input = songCreateInputSchema.parse({ title: 'Get Lucky', status: 'idea' });

    expect(valuesFromCreate({ ...input, spotifyCheckedAt: CHECKED_AT }).spotifyCheckedAt).toBe(
      CHECKED_AT,
    );
  });

  it('stores each source track still to ask Spotify about, and lasts their sum', () => {
    const input = songCreateInputSchema.parse({
      title: 'Pragma Struck',
      status: 'idea',
      sourceTracks: [SOURCE_TRACK],
    });

    expect(valuesFromCreate(input)).toMatchObject({
      durationSeconds: 292,
      sourceTracks: [{ ...SOURCE_TRACK, spotifyTrackId: null, spotifyCheckedAt: null }],
    });
  });
});
