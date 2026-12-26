import { describe, expect, it } from 'vitest';
import { fakePlaylistItemsSchema } from './fake-spotify.schema';

const TRACK_URI = `spotify:track:${'a'.repeat(22)}`;

// @FollowsBlueprint test-pure-unit
describe('fakePlaylistItemsSchema', () => {
  it('takes a hundred track addresses, as Spotify does, and no more', () => {
    const uris = Array.from({ length: 101 }, () => TRACK_URI);
    expect(fakePlaylistItemsSchema.safeParse({ uris }).success).toBe(false);
    expect(fakePlaylistItemsSchema.safeParse({ uris: uris.slice(1) }).success).toBe(true);
  });

  it.each([`x${TRACK_URI}`, `${TRACK_URI}a`, 'spotify:track:short'])('refuses %s', (uri) => {
    expect(fakePlaylistItemsSchema.safeParse({ uris: [uri] }).success).toBe(false);
  });
});
