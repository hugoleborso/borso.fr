import { CompetitionRefusalError } from '../helpers/errors/competition-refusal.types';
import { findFirstAdminKey } from './first-admin.service';
import { type MemberView, projectMember } from './member-view.core';
import { findMemberRow, updateGoal } from './members.repository';

export type { MemberView } from './member-view.core';

// @FollowsBlueprint service-orchestration
export async function getMember(memberId: string): Promise<MemberView> {
  const [row, firstAdminKey] = await Promise.all([findMemberRow(memberId), findFirstAdminKey()]);
  if (row === null) throw new CompetitionRefusalError('session-required');
  return projectMember(row, firstAdminKey);
}

export async function assertIsAdmin(memberId: string): Promise<void> {
  const member = await getMember(memberId);
  if (!member.isAdmin) throw new CompetitionRefusalError('admin-required');
}

export async function saveGoal(
  memberId: string,
  goalPoints: number,
  now: Date,
): Promise<MemberView> {
  await updateGoal(memberId, goalPoints, now);
  return await getMember(memberId);
}
