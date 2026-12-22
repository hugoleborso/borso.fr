import { describe, expect, it } from 'vitest';
import { listShards } from './shards.core';

const atShare = (share: string): string => `calc(var(--board-size) * ${share})`;

// @FollowsBlueprint test-pure-unit
describe('listShards', () => {
  it('throws each shard its own way, at three distances, over the tones in turn', () => {
    expect(listShards(4, 3)).toEqual([
      {
        id: 'shard-0',
        shiftX: atShare('0.500'),
        shiftY: atShare('0.000'),
        turn: '220deg',
        toneIndex: 0,
      },
      {
        id: 'shard-1',
        shiftX: atShare('-0.251'),
        shiftY: atShare('0.230'),
        turn: '358deg',
        toneIndex: 1,
      },
      {
        id: 'shard-2',
        shiftX: atShare('0.037'),
        shiftY: atShare('-0.418'),
        turn: '495deg',
        toneIndex: 2,
      },
      {
        id: 'shard-3',
        shiftX: atShare('0.304'),
        shiftY: atShare('0.397'),
        turn: '273deg',
        toneIndex: 0,
      },
    ]);
  });
});
