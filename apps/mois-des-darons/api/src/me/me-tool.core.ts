import type { MemberView } from '../members/members.service';
import type { Standings } from '../standings/standings.service';
import type { CompetitionView } from './competition-view.core';

const NO_POINTS = 0;

// @FollowsBlueprint core-projection
export function projectMeForTool(
  member: MemberView,
  ranking: Standings['ranking'],
  competition: CompetitionView,
) {
  const ranked = ranking.find((candidate) => candidate.memberId === member.id);
  return {
    pseudo: member.pseudo,
    isAdmin: member.isAdmin,
    points: ranked?.points ?? NO_POINTS,
    goalPoints: member.goalPoints,
    competition,
  };
}
