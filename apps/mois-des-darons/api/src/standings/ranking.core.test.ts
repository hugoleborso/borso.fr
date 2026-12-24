import { describe, expect, it } from 'vitest';
import { buildScoredSuccess } from '../../../test/standings-utils';
import { listWaitingMembers, rankMembers } from './ranking.core';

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

describe('listWaitingMembers', () => {
  const entrant = { id: 'm1', pseudo: 'Zébulon', goalPoints: 300, photoKey: null };

  it('lists the goals of the members with no rank yet, in French alphabetical order', () => {
    const waiting = listWaitingMembers(
      [entrant, { ...entrant, id: 'm2', pseudo: 'Élan', goalPoints: 150 }],
      [],
    );
    expect(waiting).toStrictEqual([
      { memberId: 'm2', pseudo: 'Élan', photoVersion: null, goalPoints: 150 },
      { memberId: 'm1', pseudo: 'Zébulon', photoVersion: null, goalPoints: 300 },
    ]);
  });

  it('leaves out who is ranked, and who picked no goal', () => {
    const ranking = rankMembers([buildScoredSuccess({ pseudo: 'Papa Poule' })]);
    const ranked = { ...entrant, id: 'Papa Poule' };
    expect(listWaitingMembers([ranked, { ...entrant, goalPoints: null }], ranking)).toEqual([]);
  });
});
