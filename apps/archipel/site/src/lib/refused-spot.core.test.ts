import { describe, expect, it } from 'vitest';
import { readActionSpot } from './refused-spot.core';

// @FollowsBlueprint test-pure-unit
describe('readActionSpot', () => {
  it('reads the corner or the edge an action aims at, and nothing for an action with neither', () => {
    expect(readActionSpot({ type: 'place-settlement', vertex: 12 })).toEqual({
      kind: 'vertex',
      vertex: 12,
    });
    expect(readActionSpot({ type: 'place-road', edge: 7 })).toEqual({ kind: 'edge', edge: 7 });
    expect(readActionSpot({ type: 'roll' })).toBeNull();
  });
});
