import { and, eq, isNotNull, isNull, or } from 'drizzle-orm';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import { toShotgunRequest } from './registration.repository';
import {
  editionParticipantClaimsTable,
  participantRoleSchema,
  paymentReferenceClaimsTable,
  shotgunRequestsTable,
  teamMembersTable,
  teamsTable,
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

export async function didDeleteLostClick(id: string): Promise<boolean> {
  const deleted = await getDatabase()
    .delete(shotgunRequestsTable)
    .where(and(eq(shotgunRequestsTable.id, id), isNull(shotgunRequestsTable.accountId)))
    .returning({ id: shotgunRequestsTable.id });
  return deleted.length > 0;
}

export async function movePaymentReferenceWithin(
  executor: DatabaseExecutor,
  reference: string,
  toRequestId: string,
): Promise<void> {
  await executor
    .update(paymentReferenceClaimsTable)
    .set({ shotgunRequestId: toRequestId })
    .where(eq(paymentReferenceClaimsTable.reference, reference));
}

// @FollowsBlueprint repository-query
export async function hasParticipantClaimOnForUpdate(
  executor: DatabaseExecutor,
  shotgunRequestId: string,
): Promise<boolean> {
  await executor
    .select({ id: shotgunRequestsTable.id })
    .from(shotgunRequestsTable)
    .where(eq(shotgunRequestsTable.id, shotgunRequestId))
    .for('update');
  const rows = await executor
    .select({ accountId: editionParticipantClaimsTable.accountId })
    .from(editionParticipantClaimsTable)
    .where(eq(editionParticipantClaimsTable.shotgunRequestId, shotgunRequestId))
    .limit(1);
  return rows.length > 0;
}

export async function didDeleteMoneylessEndedRequestWithin(
  executor: DatabaseExecutor,
  id: string,
  accountId: string,
): Promise<boolean> {
  const deleted = await executor
    .delete(shotgunRequestsTable)
    .where(
      and(
        eq(shotgunRequestsTable.id, id),
        eq(shotgunRequestsTable.accountId, accountId),
        isNull(shotgunRequestsTable.paidAt),
        isNull(shotgunRequestsTable.refundedAt),
        or(isNotNull(shotgunRequestsTable.withdrawnAt), isNotNull(shotgunRequestsTable.expiredAt)),
      ),
    )
    .returning({ id: shotgunRequestsTable.id });
  return deleted.length > 0;
}

export async function deleteTeamWithin(executor: DatabaseExecutor, teamId: string): Promise<void> {
  await executor.delete(teamMembersTable).where(eq(teamMembersTable.teamId, teamId));
  await executor.delete(teamsTable).where(eq(teamsTable.id, teamId));
}
