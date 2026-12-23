import {
  compareInFrenchOrder,
  groupSuccesses,
  type ScoredSuccess,
  sumPoints,
} from './scored-success.core';

export interface RankedMember {
  readonly rank: number;
  readonly memberId: string;
  readonly pseudo: string;
  readonly photoVersion: string | null;
  readonly points: number;
  readonly goalPoints: number | null;
}

// @FollowsBlueprint core-projection
export function rankMembers(successes: readonly ScoredSuccess[]): readonly RankedMember[] {
  const totals = groupSuccesses(successes, ({ member }) => member.id).map((group) => ({
    member: group[0].member,
    points: sumPoints(group),
  }));
  return totals
    .map(({ member, points }) => ({
      rank: totals.filter((other) => other.points > points).length + 1,
      memberId: member.id,
      pseudo: member.pseudo,
      photoVersion: member.photoVersion,
      points,
      goalPoints: member.goalPoints,
    }))
    .toSorted(
      (left, right) => left.rank - right.rank || compareInFrenchOrder(left.pseudo, right.pseudo),
    );
}
