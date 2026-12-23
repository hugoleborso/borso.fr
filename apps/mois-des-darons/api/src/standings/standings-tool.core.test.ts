import { describe, expect, it } from 'vitest';
import { projectStandingsForTool } from './standings-tool.core';

const DAYS = ['2027-01-01', '2027-01-02'];
const STANDINGS = {
  ranking: [
    {
      rank: 1,
      memberId: 'member-1',
      pseudo: 'Papa Poule',
      photoVersion: 'version-1',
      points: 45,
      goalPoints: 300,
    },
  ],
  waiting: [
    { memberId: 'member-2', pseudo: 'Tonton Bricole', photoVersion: 'version-2', goalPoints: 150 },
  ],
  race: {
    days: DAYS,
    lines: [{ memberId: 'member-1', pseudo: 'Papa Poule', cumulativePoints: [10, 45] }],
  },
  days: [
    {
      dayKey: '2027-01-01',
      points: 45,
      successes: [
        {
          memberId: 'member-1',
          pseudo: 'Papa Poule',
          taskTitle: 'Trier le garage',
          points: 45,
        },
      ],
    },
  ],
  records: [
    {
      kind: 'biggest-day',
      holder: { id: 'member-1', name: 'Papa Poule' },
      value: 35,
      day: '2027-01-02',
      sharedWith: 0,
    },
  ],
} as const;

// @FollowsBlueprint test-pure-unit
describe('projectStandingsForTool', () => {
  it('names the members and the holders, without identifiers, photos nor calendar', () => {
    expect(projectStandingsForTool(STANDINGS, false)).toEqual({
      ranking: [{ rank: 1, pseudo: 'Papa Poule', points: 45, goalPoints: 300 }],
      waiting: [{ pseudo: 'Tonton Bricole', goalPoints: 150 }],
      records: [
        { kind: 'biggest-day', holder: 'Papa Poule', value: 35, day: '2027-01-02', sharedWith: 0 },
      ],
      race: null,
    });
  });

  it('adds the race when it is asked for', () => {
    expect(projectStandingsForTool(STANDINGS, true).race).toEqual({
      days: DAYS,
      lines: [{ pseudo: 'Papa Poule', cumulativePoints: [10, 45] }],
    });
  });
});
