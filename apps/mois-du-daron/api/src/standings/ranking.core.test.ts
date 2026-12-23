import { describe, expect, it } from 'vitest';
import { buildScoredSuccess } from '../../../test/standings-utils';
import { rankMembers } from './ranking.core';

// @FollowsBlueprint test-pure-unit
describe('rankMembers', () => {
  it('adds the points of each member and puts the highest total first', () => {
    const ranking = rankMembers([
      buildScoredSuccess({ pseudo: 'Papa Poule', points: 10 }),
      buildScoredSuccess({ pseudo: 'Mamie Gâteau', points: 25 }),
      buildScoredSuccess({ pseudo: 'Papa Poule', points: 20 }),
    ]);
    expect(ranking).toStrictEqual([
      {
        rank: 1,
        memberId: 'Papa Poule',
        pseudo: 'Papa Poule',
        photoVersion: null,
        points: 30,
        goalPoints: 300,
      },
      {
        rank: 2,
        memberId: 'Mamie Gâteau',
        pseudo: 'Mamie Gâteau',
        photoVersion: null,
        points: 25,
        goalPoints: 300,
      },
    ]);
  });

  it('gives equal points one rank, in French alphabetical order, and leaves the next one empty', () => {
    const ranking = rankMembers([
      buildScoredSuccess({ pseudo: 'Zébulon', points: 5 }),
      buildScoredSuccess({ pseudo: 'Fanfan', points: 10 }),
      buildScoredSuccess({ pseudo: 'Élan', points: 10 }),
    ]);
    expect(ranking.map(({ rank, pseudo }) => [rank, pseudo])).toEqual([
      [1, 'Élan'],
      [1, 'Fanfan'],
      [3, 'Zébulon'],
    ]);
  });

  it('ranks nobody when nobody has a valid success', () => {
    expect(rankMembers([])).toEqual([]);
  });
});
