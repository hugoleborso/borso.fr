import { describe, expect, it } from 'vitest';
import { listShards } from './shards.core';

// @FollowsBlueprint test-pure-unit
describe('listShards', () => {
  it('throws each shard its own way, at three distances, over the tones in turn', () => {
    expect(listShards(4, 100, 3)).toEqual([
      { id: 'shard-0', shiftX: '100px', shiftY: '0px', turn: '220deg', toneIndex: 0 },
      { id: 'shard-1', shiftX: '-50px', shiftY: '46px', turn: '358deg', toneIndex: 1 },
      { id: 'shard-2', shiftX: '7px', shiftY: '-84px', turn: '495deg', toneIndex: 2 },
      { id: 'shard-3', shiftX: '61px', shiftY: '79px', turn: '273deg', toneIndex: 0 },
    ]);
  });
});
