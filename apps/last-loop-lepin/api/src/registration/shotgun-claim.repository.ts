import { and, eq, isNull, lte } from 'drizzle-orm';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import { toShotgunRequest } from './registration.repository';
import {
  editionParticipantClaimsTable,
  participantRoleSchema,
  shotgunRequestsTable,
} from './registration.schema';
import type { HeldPlace, ParticipantClaim } from './registration.types';

// @FollowsBlueprint repository-query
export async function findHeldPlaceWithin(
  executor: DatabaseExecutor,
  editionSlug: string,
  accountId: string,
): Promise<HeldPlace | null> {
  const rows = await executor
    .select({ claim: editionParticipantClaimsTable, request: shotgunRequestsTable })
    .from(editionParticipantClaimsTable)
    .innerJoin(
      shotgunRequestsTable,
      eq(shotgunRequestsTable.id, editionParticipantClaimsTable.shotgunRequestId),
    )
    .where(
      and(
        eq(editionParticipantClaimsTable.editionSlug, editionSlug),
        eq(editionParticipantClaimsTable.accountId, accountId),
      ),
    )
    .limit(1);
  const row = rows[0];
  if (row === undefined) return null;
  return {
    claim: { ...row.claim, role: participantRoleSchema.parse(row.claim.role) },
    request: toShotgunRequest(row.request),
  };
}

export async function didMoveParticipantClaim(
  executor: DatabaseExecutor,
  claim: ParticipantClaim,
  fromRequestId: string,
): Promise<boolean> {
  const written = await executor
    .update(editionParticipantClaimsTable)
    .set({ role: claim.role, shotgunRequestId: claim.shotgunRequestId, teamId: claim.teamId })
    .where(
      and(
        eq(editionParticipantClaimsTable.editionSlug, claim.editionSlug),
        eq(editionParticipantClaimsTable.accountId, claim.accountId),
        eq(editionParticipantClaimsTable.shotgunRequestId, fromRequestId),
      ),
    )
    .returning({ accountId: editionParticipantClaimsTable.accountId });
  return written.length > 0;
}

export async function didDeleteLostClick(id: string, now: Date): Promise<boolean> {
  const deleted = await getDatabase()
    .delete(shotgunRequestsTable)
    .where(
      and(
        eq(shotgunRequestsTable.id, id),
        isNull(shotgunRequestsTable.accountId),
        lte(shotgunRequestsTable.claimDeadline, now),
      ),
    )
    .returning({ id: shotgunRequestsTable.id });
  return deleted.length > 0;
}
