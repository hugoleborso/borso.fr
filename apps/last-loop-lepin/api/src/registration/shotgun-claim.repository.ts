import { and, eq } from 'drizzle-orm';
import type { DatabaseExecutor } from '../database/client';
import { toShotgunRequest } from './registration.repository';
import {
  editionParticipantClaimsTable,
  participantRoleSchema,
  shotgunRequestsTable,
} from './registration.schema';
import type { HeldPlace, ParticipantClaim } from './registration.types';

// @FollowsBlueprint repository-query
export async function listHeldPlacesWithin(
  executor: DatabaseExecutor,
  editionSlug: string,
  accountId: string,
): Promise<readonly HeldPlace[]> {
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
    );
  return rows.map((row) => ({
    claim: { ...row.claim, role: participantRoleSchema.parse(row.claim.role) },
    request: toShotgunRequest(row.request),
  }));
}

export async function moveParticipantClaim(
  executor: DatabaseExecutor,
  claim: ParticipantClaim,
): Promise<void> {
  await executor
    .update(editionParticipantClaimsTable)
    .set({ role: claim.role, shotgunRequestId: claim.shotgunRequestId, teamId: claim.teamId })
    .where(
      and(
        eq(editionParticipantClaimsTable.editionSlug, claim.editionSlug),
        eq(editionParticipantClaimsTable.accountId, claim.accountId),
      ),
    );
}
