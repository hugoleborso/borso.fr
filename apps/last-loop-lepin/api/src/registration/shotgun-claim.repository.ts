import { and, eq, isNotNull, isNull, or } from 'drizzle-orm';
import type { DatabaseExecutor } from '../database/client';
import type { KeptEdition } from '../edition/edition.service';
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
  edition: KeptEdition,
  claim: ParticipantClaim,
  fromRequestId: string,
): Promise<boolean> {
  const written = await edition.executor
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

export async function didDeleteLostClick(edition: KeptEdition, id: string): Promise<boolean> {
  const deleted = await edition.executor
    .delete(shotgunRequestsTable)
    .where(and(eq(shotgunRequestsTable.id, id), isNull(shotgunRequestsTable.accountId)))
    .returning({ id: shotgunRequestsTable.id });
  return deleted.length > 0;
}

// @FollowsBlueprint repository-write-refused-by-the-primary-key
export async function didClaimPaymentReference(
  edition: KeptEdition,
  reference: string,
  shotgunRequestId: string,
): Promise<boolean> {
  const written = await edition.executor
    .insert(paymentReferenceClaimsTable)
    .values({ reference, shotgunRequestId })
    .onConflictDoNothing()
    .returning({ reference: paymentReferenceClaimsTable.reference });
  return written.length > 0;
}

export async function movePaymentReferenceWithin(
  edition: KeptEdition,
  reference: string,
  toRequestId: string,
): Promise<void> {
  await edition.executor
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
  edition: KeptEdition,
  id: string,
  accountId: string,
): Promise<boolean> {
  const deleted = await edition.executor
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

export async function deleteTeamWithin(edition: KeptEdition, teamId: string): Promise<void> {
  await edition.executor.delete(teamMembersTable).where(eq(teamMembersTable.teamId, teamId));
  await edition.executor.delete(teamsTable).where(eq(teamsTable.id, teamId));
}
