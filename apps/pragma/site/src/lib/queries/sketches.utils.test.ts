import { describe, expect, it } from 'vitest';
import { listInspirationUses, moveClipInSketch, selectLanesWithClips } from './sketches.utils';

const DRUMS = { id: 'lane-a', compositionId: 'composition-1', name: 'drums', position: 0 };
const BRASS = { id: 'lane-b', compositionId: 'composition-2', name: 'brass', position: 0 };
const ON_DRUMS = { id: 'clip-1', laneId: 'lane-a', inspirationId: 'maybe', offsetSeconds: 0 };
const ON_BRASS = { id: 'clip-2', laneId: 'lane-b', inspirationId: 'maybe', offsetSeconds: 4 };
const ON_A_GONE_LANE = { ...ON_BRASS, id: 'clip-3', laneId: 'lane-gone' };
const CLIPS = [ON_DRUMS, ON_BRASS, ON_A_GONE_LANE];

// @FollowsBlueprint test-pure-unit
describe('the lanes and clips of the band', () => {
  it('gives those of one composition', () => {
    expect(selectLanesWithClips('composition-1', [DRUMS, BRASS], CLIPS)).toEqual({
      lanes: [DRUMS],
      clips: [ON_DRUMS],
    });
  });

  it('names the composition each clip is in, and skips a clip whose lane is gone', () => {
    expect(listInspirationUses([DRUMS, BRASS], CLIPS)).toEqual([
      { inspirationId: 'maybe', compositionId: 'composition-1' },
      { inspirationId: 'maybe', compositionId: 'composition-2' },
    ]);
  });

  it('moves one clip and leaves the others where they are', () => {
    const move = { clipId: 'clip-1', laneId: 'lane-b', offsetSeconds: 8 };
    expect(moveClipInSketch({ clips: [ON_DRUMS, ON_BRASS] }, move)).toEqual({
      clips: [{ ...ON_DRUMS, laneId: 'lane-b', offsetSeconds: 8 }, ON_BRASS],
    });
  });
});
