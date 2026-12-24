import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { selectPhase } from '@domain/competition-phase.core';
import { assertCompetitionIsOpen } from '../helpers/competition/competition-gate.core';
import {
  getMember,
  type MemberView,
  saveFirstGoal,
  saveGoal,
  savePortrait,
} from '../members/members.service';
import { assertPhotoCanBeUsed } from '../photos/photos.service';
import { getStandings } from '../standings/standings.service';
import { type CompetitionView, projectCompetition } from './competition-view.core';
import { projectMeForTool } from './me-tool.core';

export { defineTool } from '../mcp/mcp.service';
export { readRequestNow } from '../helpers/clock/request-clock.environment';
export { refuseInvalidInput } from '../helpers/errors/invalid-input.core';

export interface MeView {
  readonly member: MemberView | null;
  readonly competition: CompetitionView;
}

// @FollowsBlueprint service-clock-injected
export async function readMe(memberId: string | null, now: Date): Promise<MeView> {
  const competition = projectCompetition(now);
  addWideEventFields({
    'me.is_signed_in': memberId !== null,
    'competition.phase': selectPhase(now),
  });
  return {
    member: memberId === null ? null : await getMember(memberId),
    competition,
  };
}

export async function readMeForTool(memberId: string, now: Date) {
  const [member, { ranking }] = await Promise.all([
    getMember(memberId),
    getStandings({ viewerId: memberId, now }),
  ]);
  return projectMeForTool(member, ranking, projectCompetition(now));
}

export async function changeGoal(
  memberId: string,
  goalPoints: number,
  now: Date,
): Promise<MemberView> {
  assertCompetitionIsOpen(now);
  const isLockedOncePicked = selectPhase(now) === 'running';
  addWideEventFields({
    'goal.points': goalPoints,
    'goal.is_locked_once_picked': isLockedOncePicked,
  });
  const save = isLockedOncePicked ? saveFirstGoal : saveGoal;
  return await save(memberId, goalPoints, now);
}

export async function changePortrait(
  memberId: string,
  objectKey: string,
  now: Date,
): Promise<MemberView> {
  assertCompetitionIsOpen(now);
  await assertPhotoCanBeUsed({ objectKey, purpose: 'portrait', memberId });
  return await savePortrait(memberId, objectKey, now);
}
