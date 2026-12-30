import { describe, expect, it } from 'vitest';
import { hasSongFacts } from './song-facts.utils';

const NOTHING = { album: '', durationSeconds: null, deezerTrackId: null, tags: [], isrcs: [] };

// @FollowsBlueprint test-pure-unit
describe('hasSongFacts', () => {
  it('does not hold for a song the music service says nothing of', () => {
    expect(hasSongFacts(NOTHING)).toBe(false);
  });

  it.each([
    { album: 'Pablo Honey' },
    { durationSeconds: 0 },
    { deezerTrackId: '1' },
    { tags: ['rock'] },
    { isrcs: ['GBAYE9200070'] },
  ])('holds as soon as one fact is known: %o', (known) => {
    expect(hasSongFacts({ ...NOTHING, ...known })).toBe(true);
  });
});
