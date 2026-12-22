import { describe, expect, it } from 'vitest';
import { SCHOLAR_MATE_SAN, SCHOLAR_MATE_UCI } from './games.test-utils';
import { convertSanMoves } from './san-moves.core';

// @FollowsBlueprint test-pure-unit
describe('convertSanMoves', () => {
  it('writes each move as UCI', () => {
    expect(convertSanMoves(SCHOLAR_MATE_SAN)).toEqual(SCHOLAR_MATE_UCI);
  });

  it('answers null when one move is illegal', () => {
    expect(convertSanMoves(['e4', 'e4'])).toBeNull();
    expect(convertSanMoves([''])).toBeNull();
  });
});
