import { describe, expect, it } from 'vitest';
import { composeOwnScore } from './own-score.core';

function buildRanked(memberId: string, rank: number, points: number) {
  return { memberId, rank, points, pseudo: memberId, photoVersion: null, goalPoints: null };
}

function readFigureSize(points: number) {
  return composeOwnScore('m1', [buildRanked('m1', 2, points)], 'running').figureSize;
}

// @FollowsBlueprint test-pure-unit
describe('composeOwnScore', () => {
  it('finds the place of the member among the others', () => {
    const ranking = [buildRanked('m2', 1, 212), buildRanked('m1', 2, 131)];
    expect(composeOwnScore('m1', ranking, 'running')).toEqual({
      rank: 2,
      points: 131,
      placeKey: 'standings.place',
      figureSize: 'huge',
    });
    expect(composeOwnScore('m2', ranking, 'running').placeKey).toBe('standings.place-first');
  });

  it('gives no place to a member without points', () => {
    expect(composeOwnScore('m1', [], 'running')).toMatchObject({
      points: 0,
      placeKey: 'standings.place-none',
    });
  });

  it('draws a longer score smaller, so it never reaches the starburst', () => {
    expect(readFigureSize(999)).toBe('huge');
    expect(readFigureSize(1_000)).toBe('large');
    expect(readFigureSize(9_999)).toBe('large');
    expect(readFigureSize(10_000)).toBe('medium');
  });

  it('leaves room for the title of the honours board', () => {
    expect(composeOwnScore('m1', [buildRanked('m1', 1, 10)], 'over').figureSize).toBe('medium');
  });
});
