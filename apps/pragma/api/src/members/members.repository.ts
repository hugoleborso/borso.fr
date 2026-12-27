import { asc, eq, isNotNull, sql } from 'drizzle-orm';
import type { z } from 'zod';
import { deleteCredentialsOfMember } from '../auth/credentials.service';
import { deleteCalendarFeedOfMember } from '../calendar-feeds/calendar-feeds.service';
import { deleteVotesOfDeletedMember } from '../setlists/vote-deletion.service';
import { deleteScoreHistoryOfDeletedMember } from '../mastery/mastery.service';
import { deletePresencesOfDeletedMember } from '../streaks/presences.service';
import { deletePushStateOfDeletedMember } from '../notifications/notifications.service';
import { deleteWritesOfDeletedMember } from '../idempotent-writes/idempotent-writes.service';
import { deleteAssistantStateOfDeletedMember } from '../oauth/oauth.service';
import { detachInspirationsOfDeletedMember } from '../inspirations/inspirations.service';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import { type DeletionOutcome, selectDeletionOutcome } from '../helpers/persistence/deletion.core';
import {
  mergeSeenSet,
  refuseUnseenChange,
  type SeenValues,
} from '@borso/shared/persistence/database/seen-change';
import { selectWrittenRow } from '../helpers/persistence/written-row.utils';
import { barTable } from '../bars/bars.schema';
import { instrumentTable } from '../instruments/instruments.schema';
import { didClaimInstrumentsWithin } from '../instruments/instruments.service';
import { lineupOverrideSchema, setlistEntryTable } from '../setlists/setlists.schema';
import { defaultLineupSchema, songTable } from '../songs/songs.schema';
import { unassignTasksOfMemberBeingDeleted } from '../tasks/tasks.service';
import { releaseGearOfMemberBeingDeleted } from '../gear-items/gear-items-cascade.service';
import { scrubMemberFromLineup } from './lineup-scrub.core';
import {
  type InstrumentFamily,
  type InstrumentIcon,
  resolveInstrumentFamily,
  resolveInstrumentIcon,
  resolveInstrumentPosition,
} from '@domain/instrument.core';
import {
  type memberInstrumentAssignmentSchema,
  memberInstrumentTable,
  memberTable,
} from './members.schema';

export type MemberRow = typeof memberTable.$inferSelect;

type InstrumentTableRow = typeof instrumentTable.$inferSelect;

export type MemberInstrumentRow = Pick<InstrumentTableRow, 'id' | 'name'> & {
  family: InstrumentFamily;
  icon: InstrumentIcon;
  position: number;
};

type MemberInstrumentJoinedRow = Pick<
  InstrumentTableRow,
  'id' | 'name' | 'isHarmonic' | 'family' | 'icon' | 'position'
>;

// @FollowsBlueprint repository-projection
const MEMBER_PROJECTION = {
  id: memberTable.id,
  firstName: memberTable.firstName,
  color: memberTable.color,
  avatarS3Key: memberTable.avatarS3Key,
  phone: memberTable.phone,
  email: memberTable.email,
} as const;

const INSTRUMENT_PROJECTION = {
  id: instrumentTable.id,
  name: instrumentTable.name,
  isHarmonic: instrumentTable.isHarmonic,
  family: instrumentTable.family,
  icon: instrumentTable.icon,
  position: instrumentTable.position,
} as const;

function rowToMemberInstrument(row: MemberInstrumentJoinedRow): MemberInstrumentRow {
  return {
    id: row.id,
    name: row.name,
    family: resolveInstrumentFamily(row.family, row.isHarmonic),
    icon: resolveInstrumentIcon(row.icon),
    position: resolveInstrumentPosition(row.position),
  };
}

async function runInOneMemberTransaction<Result>(
  work: (executor: DatabaseExecutor) => Promise<Result>,
): Promise<Result> {
  return await getDatabase().transaction(work);
}

export async function listMembers(): Promise<MemberRow[]> {
  const database = getDatabase();
  return await database.select(MEMBER_PROJECTION).from(memberTable);
}

export type MemberPersistedShape = Omit<MemberRow, 'id'>;

async function findMemberById(id: string): Promise<MemberRow | null> {
  const [row] = await getDatabase()
    .select(MEMBER_PROJECTION)
    .from(memberTable)
    .where(eq(memberTable.id, id))
    .limit(1);
  return row ?? null;
}

// @FollowsBlueprint repository-idempotent-upsert
export async function insertMember(
  values: MemberPersistedShape & { readonly id?: string | undefined },
): Promise<MemberRow> {
  const database = getDatabase();
  const [inserted] = await database
    .insert(memberTable)
    .values(values)
    .onConflictDoNothing({ target: memberTable.id })
    .returning(MEMBER_PROJECTION);
  const written = await selectWrittenRow(
    inserted,
    async () => await findMemberById(values.id ?? ''),
  );
  return written.row;
}

// @FollowsBlueprint repository-conditional-claim
async function findClaimedMemberWithin(
  executor: DatabaseExecutor,
  memberId: string,
): Promise<MemberRow | null> {
  const [claimed] = await executor
    .update(memberTable)
    .set({ firstName: sql`${memberTable.firstName}` })
    .where(eq(memberTable.id, memberId))
    .returning(MEMBER_PROJECTION);
  return claimed ?? null;
}

export async function didClaimMemberWithin(
  executor: DatabaseExecutor,
  memberId: string,
): Promise<boolean> {
  return (await findClaimedMemberWithin(executor, memberId)) !== null;
}

export async function updateMember(
  id: string,
  updates: Partial<MemberPersistedShape>,
  seen?: SeenValues,
): Promise<MemberRow | null> {
  return await runInOneMemberTransaction(async (executor) => {
    refuseUnseenChange(seen, updates, (await findClaimedMemberWithin(executor, id)) ?? {});
    const [row] = await executor
      .update(memberTable)
      .set(updates)
      .where(eq(memberTable.id, id))
      .returning(MEMBER_PROJECTION);
    return row ?? null;
  });
}

export async function deleteMemberWithLinks(id: string): Promise<DeletionOutcome> {
  return await runInOneMemberTransaction(async (transaction) => {
    const deleted = await transaction
      .delete(memberTable)
      .where(eq(memberTable.id, id))
      .returning({ id: memberTable.id });
    await unassignBarsOwnedByMember(transaction, id);
    await scrubMemberFromSongDefaults(transaction, id);
    await scrubMemberFromSetlistOverrides(transaction, id);
    await transaction.delete(memberInstrumentTable).where(eq(memberInstrumentTable.memberId, id));
    await deleteCredentialsOfMember(transaction, id);
    await deleteCalendarFeedOfMember(transaction, id);
    await deleteVotesOfDeletedMember(transaction, id);
    await unassignTasksOfMemberBeingDeleted(transaction, id);
    await releaseGearOfMemberBeingDeleted(transaction, id);
    await deleteScoreHistoryOfDeletedMember(transaction, id);
    await deletePresencesOfDeletedMember(transaction, id);
    await deletePushStateOfDeletedMember(transaction, id);
    await deleteAssistantStateOfDeletedMember(transaction, id);
    await detachInspirationsOfDeletedMember(transaction, id);
    await deleteWritesOfDeletedMember(transaction, id);
    return selectDeletionOutcome(deleted.length);
  });
}

async function unassignBarsOwnedByMember(
  transaction: DatabaseExecutor,
  memberId: string,
): Promise<void> {
  await transaction
    .update(barTable)
    .set({ ownerMemberId: null })
    .where(eq(barTable.ownerMemberId, memberId));
}

async function scrubMemberFromSongDefaults(
  transaction: DatabaseExecutor,
  memberId: string,
): Promise<void> {
  const songs = await transaction
    .select({ id: songTable.id, defaultLineup: songTable.defaultLineup })
    .from(songTable);
  for (const songRow of songs) {
    const lineupRaw: unknown = JSON.parse(songRow.defaultLineup);
    const lineup = defaultLineupSchema.parse(lineupRaw);
    if (!(memberId in lineup)) continue;
    const scrubbed = scrubMemberFromLineup(lineup, memberId);
    await transaction
      .update(songTable)
      .set({ defaultLineup: JSON.stringify(scrubbed) })
      .where(eq(songTable.id, songRow.id));
  }
}

async function scrubMemberFromSetlistOverrides(
  transaction: DatabaseExecutor,
  memberId: string,
): Promise<void> {
  const assignmentRows = await transaction
    .select({ id: setlistEntryTable.id, lineupOverride: setlistEntryTable.lineupOverride })
    .from(setlistEntryTable)
    .where(isNotNull(setlistEntryTable.lineupOverride));
  for (const entryRow of assignmentRows) {
    if (entryRow.lineupOverride === null) continue;
    const lineupRaw: unknown = JSON.parse(entryRow.lineupOverride);
    const lineup = lineupOverrideSchema.parse(lineupRaw);
    if (!(memberId in lineup)) continue;
    const scrubbed = scrubMemberFromLineup(lineup, memberId);
    await transaction
      .update(setlistEntryTable)
      .set({ lineupOverride: JSON.stringify(scrubbed) })
      .where(eq(setlistEntryTable.id, entryRow.id));
  }
}

export async function listInstrumentsForMember(memberId: string): Promise<MemberInstrumentRow[]> {
  const database = getDatabase();
  const rows = await database
    .select(INSTRUMENT_PROJECTION)
    .from(memberInstrumentTable)
    .innerJoin(instrumentTable, eq(memberInstrumentTable.instrumentId, instrumentTable.id))
    .where(eq(memberInstrumentTable.memberId, memberId));
  return rows.map((row) => rowToMemberInstrument(row));
}

export type MemberInstrumentLink = typeof memberInstrumentTable.$inferSelect;

// @FollowsBlueprint repository-query
export async function listAllMemberInstruments(): Promise<MemberInstrumentLink[]> {
  return await getDatabase()
    .select({
      memberId: memberInstrumentTable.memberId,
      instrumentId: memberInstrumentTable.instrumentId,
    })
    .from(memberInstrumentTable)
    .orderBy(asc(memberInstrumentTable.memberId), asc(memberInstrumentTable.instrumentId));
}

export type MemberInstrumentsReplacement =
  | { readonly kind: 'replaced'; readonly instrumentIds: readonly string[] }
  | { readonly kind: 'member-not-found' }
  | { readonly kind: 'instrument-not-found' };

export type MemberInstrumentsAssignment = Readonly<
  z.infer<typeof memberInstrumentAssignmentSchema>
>;

export async function replaceMemberInstruments(
  memberId: string,
  { instrumentIds, instrumentIdsSeen }: MemberInstrumentsAssignment,
): Promise<MemberInstrumentsReplacement> {
  return await runInOneMemberTransaction(
    async (transaction): Promise<MemberInstrumentsReplacement> => {
      const areInstrumentsClaimed = await didClaimInstrumentsWithin(transaction, instrumentIds);
      if (!areInstrumentsClaimed) return { kind: 'instrument-not-found' };
      const isMemberClaimed = await didClaimMemberWithin(transaction, memberId);
      if (!isMemberClaimed) return { kind: 'member-not-found' };
      const stored = await transaction
        .delete(memberInstrumentTable)
        .where(eq(memberInstrumentTable.memberId, memberId))
        .returning({ instrumentId: memberInstrumentTable.instrumentId });
      const merged = mergeSeenSet(
        instrumentIdsSeen,
        instrumentIds,
        stored.map(({ instrumentId }) => instrumentId),
      );
      if (merged.length > 0) {
        await transaction
          .insert(memberInstrumentTable)
          .values(merged.map((instrumentId) => ({ memberId, instrumentId })));
      }
      return { kind: 'replaced', instrumentIds: merged };
    },
  );
}
