import { selectPhotoVersion } from '../photos/photo-key.core';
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

export interface Entrant {
  readonly id: string;
  readonly pseudo: string;
  readonly goalPoints: number | null;
  readonly photoKey: string | null;
}

export interface WaitingMember {
  readonly memberId: string;
  readonly pseudo: string;
  readonly photoVersion: string | null;
  readonly goalPoints: number;
}

export function listWaitingMembers(
  members: readonly Entrant[],
  ranking: readonly RankedMember[],
): readonly WaitingMember[] {
  const rankedIds = new Set(ranking.map(({ memberId }) => memberId));
  return members
    .flatMap(({ id, pseudo, goalPoints, photoKey }) =>
      goalPoints === null || rankedIds.has(id)
        ? []
        : [{ memberId: id, pseudo, photoVersion: selectPhotoVersion(photoKey), goalPoints }],
    )
    .toSorted((left, right) => compareInFrenchOrder(left.pseudo, right.pseudo));
}
