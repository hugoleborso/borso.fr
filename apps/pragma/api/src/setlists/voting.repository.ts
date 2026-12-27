import { and, asc, eq, sql } from 'drizzle-orm';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import { refuseUnseenChange, type SeenValues } from '../helpers/persistence/seen-change.core';

import {
  setlistBreakTable,
  setlistEntryTable,
  setlistTable,
  setlistVoteTable,
} from './setlists.schema';

export interface VoteRow {
  setlistId: string;
  memberId: string;
  songId: string;
  points: number;
  updatedAt: Date;
}

// @FollowsBlueprint repository-projection
const VOTE_PROJECTION = {
  setlistId: setlistVoteTable.setlistId,
  memberId: setlistVoteTable.memberId,
  songId: setlistVoteTable.songId,
  points: setlistVoteTable.points,
  updatedAt: setlistVoteTable.updatedAt,
} as const;

// @FollowsBlueprint repository-query
export async function listVotesOfSetlist(setlistId: string): Promise<VoteRow[]> {
  return await listVotesOfSetlistWithin(getDatabase(), setlistId);
}

export async function listVotesOfSetlistWithin(
  executor: DatabaseExecutor,
  setlistId: string,
): Promise<VoteRow[]> {
  return await executor
    .select(VOTE_PROJECTION)
    .from(setlistVoteTable)
    .where(eq(setlistVoteTable.setlistId, setlistId));
}

// @FollowsBlueprint repository-query
export async function listAllVotes(): Promise<VoteRow[]> {
  return await getDatabase()
    .select(VOTE_PROJECTION)
    .from(setlistVoteTable)
    .orderBy(
      asc(setlistVoteTable.setlistId),
      asc(setlistVoteTable.memberId),
      asc(setlistVoteTable.songId),
    );
}

export async function listVotesOfMember(setlistId: string, memberId: string): Promise<VoteRow[]> {
  return await listVotesOfMemberWithin(getDatabase(), setlistId, memberId);
}

export async function listVotesOfMemberWithin(
  executor: DatabaseExecutor,
  setlistId: string,
  memberId: string,
): Promise<VoteRow[]> {
  return await executor
    .select(VOTE_PROJECTION)
    .from(setlistVoteTable)
    .where(and(eq(setlistVoteTable.setlistId, setlistId), eq(setlistVoteTable.memberId, memberId)));
}

export async function upsertVoteWithin(executor: DatabaseExecutor, values: VoteRow): Promise<void> {
  await executor
    .insert(setlistVoteTable)
    .values(values)
    .onConflictDoUpdate({
      target: [setlistVoteTable.setlistId, setlistVoteTable.memberId, setlistVoteTable.songId],
      set: { points: values.points, updatedAt: values.updatedAt },
    });
}

export async function deleteVoteWithin(
  executor: DatabaseExecutor,
  setlistId: string,
  memberId: string,
  songId: string,
): Promise<void> {
  await executor
    .delete(setlistVoteTable)
    .where(
      and(
        eq(setlistVoteTable.setlistId, setlistId),
        eq(setlistVoteTable.memberId, memberId),
        eq(setlistVoteTable.songId, songId),
      ),
    );
}

export async function deleteVotesOfMember(
  executor: DatabaseExecutor,
  memberId: string,
): Promise<number> {
  const deleted = await executor
    .delete(setlistVoteTable)
    .where(eq(setlistVoteTable.memberId, memberId))
    .returning({ songId: setlistVoteTable.songId });
  return deleted.length;
}

export async function deleteVotesOfSong(
  executor: DatabaseExecutor,
  songId: string,
): Promise<number> {
  const deleted = await executor
    .delete(setlistVoteTable)
    .where(eq(setlistVoteTable.songId, songId))
    .returning({ songId: setlistVoteTable.songId });
  return deleted.length;
}

interface ProposedEntry {
  readonly id: string | undefined;
  readonly songId: string;
  readonly position: number;
}

export async function replaceEntriesWithProposalWithin(
  executor: DatabaseExecutor,
  setlistId: string,
  proposed: readonly ProposedEntry[],
  status: string,
): Promise<void> {
  await executor.delete(setlistEntryTable).where(eq(setlistEntryTable.setlistId, setlistId));
  await executor.delete(setlistBreakTable).where(eq(setlistBreakTable.setlistId, setlistId));
  if (proposed.length > 0) {
    await executor
      .insert(setlistEntryTable)
      .values(proposed.map((entry) => ({ ...entry, setlistId })));
  }
  await executor.update(setlistTable).set({ status }).where(eq(setlistTable.id, setlistId));
}

export interface VoteSettings {
  readonly status?: string | undefined;
  readonly targetSongCount?: number | undefined;
}

export async function updateVoteSettings(
  setlistId: string,
  settings: VoteSettings,
  seen?: SeenValues,
): Promise<number> {
  return await getDatabase().transaction(async (executor) => {
    const [stored] = await executor
      .update(setlistTable)
      .set({ name: sql`${setlistTable.name}` })
      .where(eq(setlistTable.id, setlistId))
      .returning({ status: setlistTable.status, targetSongCount: setlistTable.targetSongCount });
    refuseUnseenChange(seen, settings, stored ?? {});
    const updated = await executor
      .update(setlistTable)
      .set(settings)
      .where(eq(setlistTable.id, setlistId))
      .returning({ id: setlistTable.id });
    return updated.length;
  });
}
