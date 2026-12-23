import { describe, expect, it } from 'vitest';
import { projectCompetition } from './competition-view.core';
import { projectMeForTool } from './me-tool.core';

const MEMBER = {
  id: 'member-1',
  pseudo: 'Papa Poule',
  goalPoints: 300,
  isAdmin: false,
  photoVersion: 'version-1',
};
const COMPETITION = projectCompetition(new Date('2027-01-12T10:00:00+01:00'));

function buildRanked(memberId: string, points: number) {
  return { rank: 1, memberId, pseudo: 'x', photoVersion: null, points, goalPoints: 300 };
}

// @FollowsBlueprint test-pure-unit
describe('projectMeForTool', () => {
  it('gives the member their own points, goal and right, without their photo', () => {
    const ranking = [buildRanked('member-2', 80), buildRanked('member-1', 45)];
    expect(projectMeForTool(MEMBER, ranking, COMPETITION)).toEqual({
      pseudo: 'Papa Poule',
      isAdmin: false,
      points: 45,
      goalPoints: 300,
      competition: COMPETITION,
    });
  });

  it('counts no points for a member who is not ranked', () => {
    expect(projectMeForTool(MEMBER, [], COMPETITION).points).toBe(0);
  });
});
