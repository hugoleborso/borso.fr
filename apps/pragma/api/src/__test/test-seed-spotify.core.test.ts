import { selectResolvableIsrc } from '@domain/isrc.core';
import { selectSpotifyTrackId } from '@domain/spotify-playlist.core';
import { describe, expect, it } from 'vitest';
import { ISRC_THE_FAKE_LACKS } from './fake-spotify.core';
import { SEED_SONGS } from './test-seed-fixture.core';
import { readSeedRecording } from './test-seed-spotify.core';

function describeRecording(title: string): string {
  const recording = readSeedRecording(title);
  const isrc = selectResolvableIsrc(recording.isrcs);
  if (isrc !== null) return isrc === ISRC_THE_FAKE_LACKS ? 'lacking' : 'found';
  const pasted = selectSpotifyTrackId({ spotifyTrackId: null, links: recording.links });
  return pasted === null ? 'no isrc' : 'pasted';
}

// @FollowsBlueprint test-pure-unit
describe('the seeded recordings', () => {
  it('hold every kind of song an export meets', () => {
    expect(
      Object.fromEntries(SEED_SONGS.map(({ title }) => [title, describeRecording(title)])),
    ).toStrictEqual({
      'Slow Burn': 'found',
      'Midnight Drive': 'found',
      Lightning: 'found',
      Afterglow: 'lacking',
      'Runaway Sun': 'no isrc',
      'Last Call': 'pasted',
    });
  });

  it('give each found song an ISRC of its own', () => {
    const isrcs = SEED_SONGS.flatMap(({ title }) => readSeedRecording(title).isrcs);
    expect(new Set(isrcs).size).toBe(4);
  });
});
