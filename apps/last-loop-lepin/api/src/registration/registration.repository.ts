import { and, eq, inArray, isNull, notInArray } from 'drizzle-orm';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import {
  editionParticipantClaimsTable,
  participantRoleSchema,
  paymentMethodSchema,
  paymentReferenceClaimsTable,
  paymentStatusSchema,
  registrationKindSchema,
  shotgunRequestsTable,
  teamMembersTable,
  teamsTable,
  waiverAcceptancesTable,
} from './registration.schema';
import type {
  ParticipantClaim,
  ShotgunRequestChange,
  ShotgunRequestRecord,
  Team,
  TeamMember,
  WaiverAcceptance,
} from './registration.types';

type ShotgunRequestRow = typeof shotgunRequestsTable.$inferSelect;

export function toShotgunRequest(row: ShotgunRequestRow): ShotgunRequestRecord {
  return {
    ...row,
    kind: registrationKindSchema.parse(row.kind),
    paymentMethod: paymentMethodSchema.parse(row.paymentMethod),
    paymentStatus: paymentStatusSchema.parse(row.paymentStatus),
  };
}

export async function runInOneTransaction<Result>(
  work: (executor: DatabaseExecutor) => Promise<Result>,
): Promise<Result> {
  return await getDatabase().transaction(work);
}

// @FollowsBlueprint repository-write-refused-by-the-primary-key
export async function didClaimParticipation(
  executor: DatabaseExecutor,
  claim: ParticipantClaim,
): Promise<boolean> {
  const written = await executor
    .insert(editionParticipantClaimsTable)
    .values(claim)
    .onConflictDoNothing()
    .returning({ accountId: editionParticipantClaimsTable.accountId });
  return written.length > 0;
}

// @FollowsBlueprint repository-write-refused-by-the-primary-key
export async function didClaimPaymentReference(
  executor: DatabaseExecutor,
  reference: string,
  shotgunRequestId: string,
): Promise<boolean> {
  const written = await executor
    .insert(paymentReferenceClaimsTable)
    .values({ reference, shotgunRequestId })
    .onConflictDoNothing()
    .returning({ reference: paymentReferenceClaimsTable.reference });
  return written.length > 0;
}

export async function insertShotgunRequest(
  executor: DatabaseExecutor,
  request: ShotgunRequestRecord,
): Promise<void> {
  await executor.insert(shotgunRequestsTable).values(request);
}

export async function insertTeam(executor: DatabaseExecutor, team: Team): Promise<void> {
  await executor.insert(teamsTable).values(team);
}

// @FollowsBlueprint repository-write-refused-by-the-primary-key
export async function didTakeTeamSlot(
  executor: DatabaseExecutor,
  member: TeamMember,
): Promise<boolean> {
  const written = await executor
    .insert(teamMembersTable)
    .values(member)
    .onConflictDoNothing()
    .returning({ slotIndex: teamMembersTable.slotIndex });
  return written.length > 0;
}

// @FollowsBlueprint repository-query
export async function listTeamMembers(
  executor: DatabaseExecutor,
  teamIds: readonly string[],
): Promise<readonly TeamMember[]> {
  if (teamIds.length === 0) return [];
  return executor
    .select()
    .from(teamMembersTable)
    .where(inArray(teamMembersTable.teamId, [...teamIds]));
}

export async function listMembersOfTeams(
  teamIds: readonly string[],
): Promise<readonly TeamMember[]> {
  return listTeamMembers(getDatabase(), teamIds);
}

// @FollowsBlueprint repository-query
export async function listEditionRequests(
  editionSlug: string,
  executor: DatabaseExecutor = getDatabase(),
): Promise<readonly ShotgunRequestRecord[]> {
  const rows = await executor
    .select()
    .from(shotgunRequestsTable)
    .where(eq(shotgunRequestsTable.editionSlug, editionSlug));
  return rows.map(toShotgunRequest);
}

// @FollowsBlueprint repository-query
export async function findShotgunRequest(id: string): Promise<ShotgunRequestRecord | null> {
  const rows = await getDatabase()
    .select()
    .from(shotgunRequestsTable)
    .where(eq(shotgunRequestsTable.id, id))
    .limit(1);
  const row = rows[0];
  return row === undefined ? null : toShotgunRequest(row);
}

// @FollowsBlueprint repository-query
export async function findShotgunRequestByReference(
  reference: string,
): Promise<ShotgunRequestRecord | null> {
  const rows = await getDatabase()
    .select({ request: shotgunRequestsTable })
    .from(paymentReferenceClaimsTable)
    .innerJoin(
      shotgunRequestsTable,
      eq(shotgunRequestsTable.id, paymentReferenceClaimsTable.shotgunRequestId),
    )
    .where(eq(paymentReferenceClaimsTable.reference, reference))
    .limit(1);
  const row = rows[0];
  return row === undefined ? null : toShotgunRequest(row.request);
}

// @FollowsBlueprint repository-query
export async function findParticipantClaim(
  editionSlug: string,
  accountId: string,
): Promise<ParticipantClaim | null> {
  const rows = await getDatabase()
    .select()
    .from(editionParticipantClaimsTable)
    .where(
      and(
        eq(editionParticipantClaimsTable.editionSlug, editionSlug),
        eq(editionParticipantClaimsTable.accountId, accountId),
      ),
    )
    .limit(1);
  const row = rows[0];
  return row === undefined ? null : { ...row, role: participantRoleSchema.parse(row.role) };
}

// @FollowsBlueprint repository-query
export async function listEditionTeams(editionSlug: string): Promise<readonly Team[]> {
  return getDatabase().select().from(teamsTable).where(eq(teamsTable.editionSlug, editionSlug));
}

// @FollowsBlueprint repository-query
export async function findTeam(teamId: string): Promise<Team | null> {
  const rows = await getDatabase()
    .select()
    .from(teamsTable)
    .where(eq(teamsTable.id, teamId))
    .limit(1);
  return rows[0] ?? null;
}

// @FollowsBlueprint repository-query
export async function listEditionWaiverAcceptances(
  editionSlug: string,
): Promise<readonly WaiverAcceptance[]> {
  return getDatabase()
    .select()
    .from(waiverAcceptancesTable)
    .where(eq(waiverAcceptancesTable.editionSlug, editionSlug));
}

// @FollowsBlueprint repository-idempotent-upsert
export async function upsertWaiverAcceptance(acceptance: WaiverAcceptance): Promise<void> {
  await getDatabase()
    .insert(waiverAcceptancesTable)
    .values(acceptance)
    .onConflictDoUpdate({
      target: [waiverAcceptancesTable.editionSlug, waiverAcceptancesTable.accountId],
      set: {
        textVersion: acceptance.textVersion,
        textSha256: acceptance.textSha256,
        acceptedAt: acceptance.acceptedAt,
      },
    });
}

async function didUpdateRequest(
  executor: DatabaseExecutor,
  id: string,
  values: Partial<typeof shotgunRequestsTable.$inferInsert>,
  ...conditions: Parameters<typeof and>
): Promise<boolean> {
  const written = await executor
    .update(shotgunRequestsTable)
    .set(values)
    .where(and(eq(shotgunRequestsTable.id, id), ...conditions))
    .returning({ id: shotgunRequestsTable.id });
  return written.length > 0;
}

const SETTLED_PAYMENT_STATUSES = ['paid', 'refunded'];

function listStillOpenConditions() {
  return [
    isNull(shotgunRequestsTable.expiredAt),
    isNull(shotgunRequestsTable.withdrawnAt),
    notInArray(shotgunRequestsTable.paymentStatus, SETTLED_PAYMENT_STATUSES),
  ];
}

export async function didStartHolding(
  executor: DatabaseExecutor,
  id: string,
  holdingSince: Date,
): Promise<boolean> {
  return didUpdateRequest(
    executor,
    id,
    { holdingSince },
    isNull(shotgunRequestsTable.holdingSince),
    ...listStillOpenConditions(),
  );
}

export async function didReleaseHolding(id: string): Promise<boolean> {
  return didUpdateRequest(getDatabase(), id, { holdingSince: null }, ...listStillOpenConditions());
}

export async function didExpire(id: string, expiredAt: Date): Promise<boolean> {
  return didUpdateRequest(getDatabase(), id, { expiredAt }, ...listStillOpenConditions());
}

export async function didWithdrawOpenRequestWithin(
  executor: DatabaseExecutor,
  id: string,
  change: ShotgunRequestChange & { readonly withdrawnAt: Date },
): Promise<boolean> {
  const written = await executor
    .update(shotgunRequestsTable)
    .set(change)
    .where(and(eq(shotgunRequestsTable.id, id), ...listStillOpenConditions()))
    .returning({ id: shotgunRequestsTable.id });
  return written.length > 0;
}

export async function didDeclareTransfer(id: string, declaredAt: Date): Promise<boolean> {
  return didUpdateRequest(
    getDatabase(),
    id,
    { paymentStatus: 'declared', transferDeclaredAt: declaredAt },
    ...listStillOpenConditions(),
  );
}

// @FollowsBlueprint repository-query
export async function findShotgunRequestForUpdate(
  executor: DatabaseExecutor,
  id: string,
): Promise<ShotgunRequestRecord | null> {
  const rows = await executor
    .select()
    .from(shotgunRequestsTable)
    .where(eq(shotgunRequestsTable.id, id))
    .limit(1)
    .for('update');
  const row = rows[0];
  return row === undefined ? null : toShotgunRequest(row);
}

export async function updateShotgunRequest(
  executor: DatabaseExecutor,
  id: string,
  change: ShotgunRequestChange,
): Promise<void> {
  await executor.update(shotgunRequestsTable).set(change).where(eq(shotgunRequestsTable.id, id));
}

export async function deleteEditionRegistrations(editionSlug: string): Promise<void> {
  const database = getDatabase();
  const requests = await database
    .select({ id: shotgunRequestsTable.id })
    .from(shotgunRequestsTable)
    .where(eq(shotgunRequestsTable.editionSlug, editionSlug));
  const teams = await database
    .select({ id: teamsTable.id })
    .from(teamsTable)
    .where(eq(teamsTable.editionSlug, editionSlug));
  await database.transaction(async (transaction) => {
    if (requests.length > 0) {
      await transaction.delete(paymentReferenceClaimsTable).where(
        inArray(
          paymentReferenceClaimsTable.shotgunRequestId,
          requests.map((request) => request.id),
        ),
      );
    }
    if (teams.length > 0) {
      await transaction.delete(teamMembersTable).where(
        inArray(
          teamMembersTable.teamId,
          teams.map((team) => team.id),
        ),
      );
    }
    await transaction.delete(teamsTable).where(eq(teamsTable.editionSlug, editionSlug));
    await transaction
      .delete(shotgunRequestsTable)
      .where(eq(shotgunRequestsTable.editionSlug, editionSlug));
    await transaction
      .delete(editionParticipantClaimsTable)
      .where(eq(editionParticipantClaimsTable.editionSlug, editionSlug));
    await transaction
      .delete(waiverAcceptancesTable)
      .where(eq(waiverAcceptancesTable.editionSlug, editionSlug));
  });
}
