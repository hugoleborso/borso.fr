import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { assertCompetitionIsOpen } from '../helpers/competition/competition-gate.core';
import { CompetitionRefusalError } from '../helpers/errors/competition-refusal.types';
import { assertAdminChangeIsAllowed, assertPasswordCanBeReplaced } from './admin-change.core';
import { findFirstAdminKey } from './first-admin.service';
import {
  type BoardMember,
  type MemberView,
  projectBoardMember,
  projectMember,
  projectTeam,
  projectTeamMember,
  type TeamMemberView,
} from './member-view.core';
import {
  findMemberRow,
  didSaveMissingGoal,
  listMemberRows,
  updateAdminRight,
  updateGoal,
  updatePortrait,
} from './members.repository';

export { readRequestNow } from '../helpers/clock/request-clock.environment';
export { refuseInvalidInput } from '../helpers/errors/invalid-input.core';
export type { BoardMember, MemberView } from './member-view.core';

export interface AdminRightChange {
  readonly actorId: string;
  readonly memberId: string;
  readonly isAdmin: boolean;
  readonly now: Date;
}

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

export async function saveFirstGoal(
  memberId: string,
  goalPoints: number,
  now: Date,
): Promise<MemberView> {
  const isSaved = await didSaveMissingGoal(memberId, goalPoints, now);
  if (!isSaved) throw new CompetitionRefusalError('goal-locked');
  return await getMember(memberId);
}

export async function savePortrait(
  memberId: string,
  photoKey: string,
  now: Date,
): Promise<MemberView> {
  await updatePortrait(memberId, photoKey, now);
  return await getMember(memberId);
}

export async function getPortraitKey(memberId: string): Promise<string> {
  const row = await findMemberRow(memberId);
  if (row === null) throw new CompetitionRefusalError('member-not-found');
  if (row.photoKey === null) throw new CompetitionRefusalError('photo-not-found');
  return row.photoKey;
}

export async function listTeam(): Promise<readonly TeamMemberView[]> {
  const [rows, firstAdminKey] = await Promise.all([listMemberRows(), findFirstAdminKey()]);
  addWideEventFields({ 'team.member_count': rows.length });
  return projectTeam(rows, firstAdminKey);
}

export async function listBoardMembers(): Promise<readonly BoardMember[]> {
  const rows = await listMemberRows();
  return rows.map(projectBoardMember);
}

export async function listAdminIds(): Promise<readonly string[]> {
  const team = await listTeam();
  return team.filter((member) => member.isAdmin).map((member) => member.id);
}

async function getTeamMember(memberId: string): Promise<TeamMemberView> {
  const [row, firstAdminKey] = await Promise.all([findMemberRow(memberId), findFirstAdminKey()]);
  if (row === null) throw new CompetitionRefusalError('member-not-found');
  return projectTeamMember(row, firstAdminKey);
}

export async function changeAdminRight(change: AdminRightChange): Promise<TeamMemberView> {
  addWideEventFields({
    'team.changed_member_id': change.memberId,
    'team.is_admin': change.isAdmin,
  });
  assertCompetitionIsOpen(change.now);
  const target = await getTeamMember(change.memberId);
  assertAdminChangeIsAllowed({ actorId: change.actorId, target, isAdmin: change.isAdmin });
  await updateAdminRight(change.memberId, change.isAdmin, change.now);
  return await getTeamMember(change.memberId);
}

export async function assertPasswordOfMemberCanBeReplaced(memberId: string): Promise<void> {
  const [row, firstAdminKey] = await Promise.all([findMemberRow(memberId), findFirstAdminKey()]);
  if (row === null) throw new CompetitionRefusalError('member-not-found');
  assertPasswordCanBeReplaced(row.username, firstAdminKey);
}
