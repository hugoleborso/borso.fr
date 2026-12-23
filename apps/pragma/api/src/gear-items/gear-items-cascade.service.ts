import type { DatabaseExecutor } from '../database/client';
import { deleteGearOfDeletedSession, releaseGearOfDeletedMember } from './gear-items.repository';

// @FollowsBlueprint service-passthrough
// eslint-disable-next-line borso/api-slice-adds-wide-event-fields -- members.service.ts and sessions.service.ts add the id of the deleted object
export async function releaseGearOfMemberBeingDeleted(
  transaction: DatabaseExecutor,
  memberId: string,
): Promise<void> {
  await releaseGearOfDeletedMember(transaction, memberId);
}

// @FollowsBlueprint service-passthrough
export async function deleteGearOfSessionBeingDeleted(
  transaction: DatabaseExecutor,
  sessionId: string,
): Promise<void> {
  await deleteGearOfDeletedSession(transaction, sessionId);
}
