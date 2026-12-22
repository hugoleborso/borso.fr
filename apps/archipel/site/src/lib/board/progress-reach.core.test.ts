import { describe, expect, it } from 'vitest';
import { readProgressReach } from './progress-reach.core';

// @FollowsBlueprint test-pure-unit
describe('readProgressReach', () => {
  it('aims a card at the corner, edge or tile it names, and a card with no spot at none', () => {
    expect(readProgressReach({ kind: 'cheaper-city', vertex: 2 })).toEqual({
      kind: 'spot',
      type: 'play-progress-card',
      address: { kind: 'vertex', vertex: 2 },
    });
    expect(readProgressReach({ kind: 'collect-gifts' })).toEqual({ kind: 'none' });
  });

  it('aims a token swap as a move from one tile to the other', () => {
    expect(readProgressReach({ kind: 'swap-number-tokens', tiles: [4, 9] })).toEqual({
      kind: 'move',
      type: 'play-progress-card',
      move: { from: { kind: 'tile', tile: 4 }, to: { kind: 'tile', tile: 9 } },
    });
  });
});
