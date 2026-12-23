import { assertGoalIsUnlocked } from '../helpers/competition/competition-gate.core';
import { getMember, type MemberView, saveGoal } from '../members/members.service';
import { type CompetitionView, projectCompetition } from './competition-view.core';

export { readRequestNow } from '../helpers/clock/request-clock.environment';
export { refuseInvalidInput } from '../helpers/errors/invalid-input.core';

export interface MeView {
  readonly member: MemberView | null;
  readonly competition: CompetitionView;
}

// @FollowsBlueprint service-clock-injected
export async function readMe(memberId: string | null, now: Date): Promise<MeView> {
  return {
    member: memberId === null ? null : await getMember(memberId),
    competition: projectCompetition(now),
  };
}

export async function changeGoal(
  memberId: string,
  goalPoints: number,
  now: Date,
): Promise<MemberView> {
  assertGoalIsUnlocked(now);
  return await saveGoal(memberId, goalPoints, now);
}
