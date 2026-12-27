import { and, asc, eq, sql } from 'drizzle-orm';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import { type DeletionOutcome, selectDeletionOutcome } from '../helpers/persistence/deletion.core';
import {
  refuseUnseenChange,
  type SeenValues,
} from '@borso/shared/persistence/database/seen-change';

import {
  masteryDefaultTable,
  masteryOverrideTable,
  masteryScoreChangeTable,
} from './mastery.schema';

export interface MasteryDefaultRow {
  memberId: string;
  instrumentId: string;
  score: number;
}

export interface MasteryOverrideRow {
  memberId: string;
  instrumentId: string;
  songId: string;
  score: number;
}

export interface MasteryScoreChangeRow extends MasteryOverrideRow {
  changedAt: Date;
}

const NO_SCORE = { score: null };

// @FollowsBlueprint repository-query
export async function listMasteryDefaults(): Promise<MasteryDefaultRow[]> {
  const database = getDatabase();
  return await database
    .select({
      memberId: masteryDefaultTable.memberId,
      instrumentId: masteryDefaultTable.instrumentId,
      score: masteryDefaultTable.score,
    })
    .from(masteryDefaultTable);
}

// @FollowsBlueprint repository-idempotent-upsert
export async function upsertMasteryDefault(
  row: MasteryDefaultRow,
  seen?: SeenValues,
): Promise<void> {
  await getDatabase().transaction(async (transaction) => {
    const claimStored = async () =>
      await transaction
        .update(masteryDefaultTable)
        .set({ score: sql`${masteryDefaultTable.score}` })
        .where(
          and(
            eq(masteryDefaultTable.memberId, row.memberId),
            eq(masteryDefaultTable.instrumentId, row.instrumentId),
          ),
        )
        .returning({ score: masteryDefaultTable.score });
    let [stored] = await claimStored();
    if (stored === undefined) {
      refuseUnseenChange(seen, row, NO_SCORE);
      const first = await transaction
        .insert(masteryDefaultTable)
        .values(row)
        .onConflictDoNothing()
        .returning({ score: masteryDefaultTable.score });
      if (first.length > 0) return;
      [stored] = await claimStored();
    }
    refuseUnseenChange(seen, row, stored ?? NO_SCORE);
    await transaction
      .insert(masteryDefaultTable)
      .values(row)
      .onConflictDoUpdate({
        target: [masteryDefaultTable.memberId, masteryDefaultTable.instrumentId],
        set: { score: row.score },
      });
  });
}

export async function deleteMasteryDefault(
  memberId: string,
  instrumentId: string,
): Promise<DeletionOutcome> {
  const database = getDatabase();
  const deleted = await database
    .delete(masteryDefaultTable)
    .where(
      and(
        eq(masteryDefaultTable.memberId, memberId),
        eq(masteryDefaultTable.instrumentId, instrumentId),
      ),
    )
    .returning({ memberId: masteryDefaultTable.memberId });
  return selectDeletionOutcome(deleted.length);
}

export async function listMasteryOverridesForSong(songId: string): Promise<MasteryOverrideRow[]> {
  const database = getDatabase();
  return await database
    .select({
      memberId: masteryOverrideTable.memberId,
      instrumentId: masteryOverrideTable.instrumentId,
      songId: masteryOverrideTable.songId,
      score: masteryOverrideTable.score,
    })
    .from(masteryOverrideTable)
    .where(eq(masteryOverrideTable.songId, songId));
}

export async function listAllMasteryOverrides(): Promise<MasteryOverrideRow[]> {
  const database = getDatabase();
  return await database
    .select({
      memberId: masteryOverrideTable.memberId,
      instrumentId: masteryOverrideTable.instrumentId,
      songId: masteryOverrideTable.songId,
      score: masteryOverrideTable.score,
    })
    .from(masteryOverrideTable)
    .orderBy(
      asc(masteryOverrideTable.songId),
      asc(masteryOverrideTable.memberId),
      asc(masteryOverrideTable.instrumentId),
    );
}

// @FollowsBlueprint repository-projection
const SCORE_CHANGE_PROJECTION = {
  memberId: masteryScoreChangeTable.memberId,
  instrumentId: masteryScoreChangeTable.instrumentId,
  songId: masteryScoreChangeTable.songId,
  score: masteryScoreChangeTable.score,
  changedAt: masteryScoreChangeTable.changedAt,
} as const;

export async function listAllScoreChanges(): Promise<MasteryScoreChangeRow[]> {
  return await getDatabase()
    .select(SCORE_CHANGE_PROJECTION)
    .from(masteryScoreChangeTable)
    .orderBy(
      asc(masteryScoreChangeTable.changedAt),
      asc(masteryScoreChangeTable.songId),
      asc(masteryScoreChangeTable.memberId),
      asc(masteryScoreChangeTable.instrumentId),
    );
}

export async function listScoreChangesForSong(songId: string): Promise<MasteryScoreChangeRow[]> {
  const database = getDatabase();
  return await database
    .select(SCORE_CHANGE_PROJECTION)
    .from(masteryScoreChangeTable)
    .where(eq(masteryScoreChangeTable.songId, songId))
    .orderBy(asc(masteryScoreChangeTable.changedAt));
}

export async function upsertMasteryOverride(
  row: MasteryOverrideRow,
  changedAt: Date,
  seen?: SeenValues,
): Promise<void> {
  const database = getDatabase();
  await database.transaction(async (transaction) => {
    const claimStored = async () =>
      await transaction
        .update(masteryOverrideTable)
        .set({ score: sql`${masteryOverrideTable.score}` })
        .where(
          and(
            eq(masteryOverrideTable.memberId, row.memberId),
            eq(masteryOverrideTable.instrumentId, row.instrumentId),
            eq(masteryOverrideTable.songId, row.songId),
          ),
        )
        .returning({ score: masteryOverrideTable.score });
    let [stored] = await claimStored();
    let isWritten = false;
    if (stored === undefined) {
      refuseUnseenChange(seen, row, NO_SCORE);
      const first = await transaction
        .insert(masteryOverrideTable)
        .values(row)
        .onConflictDoNothing()
        .returning({ score: masteryOverrideTable.score });
      isWritten = first.length > 0;
      if (!isWritten) [stored] = await claimStored();
    }
    if (!isWritten) {
      refuseUnseenChange(seen, row, stored ?? NO_SCORE);
      await transaction
        .insert(masteryOverrideTable)
        .values(row)
        .onConflictDoUpdate({
          target: [
            masteryOverrideTable.memberId,
            masteryOverrideTable.instrumentId,
            masteryOverrideTable.songId,
          ],
          set: { score: row.score },
        });
    }
    await transaction.insert(masteryScoreChangeTable).values({ ...row, changedAt });
  });
}

export async function deleteMasteryOverride(
  memberId: string,
  instrumentId: string,
  songId: string,
  changedAt: Date,
): Promise<DeletionOutcome> {
  const database = getDatabase();
  return await database.transaction(async (transaction) => {
    const deleted = await transaction
      .delete(masteryOverrideTable)
      .where(
        and(
          eq(masteryOverrideTable.memberId, memberId),
          eq(masteryOverrideTable.instrumentId, instrumentId),
          eq(masteryOverrideTable.songId, songId),
        ),
      )
      .returning({ memberId: masteryOverrideTable.memberId });
    const [fallback] = await transaction
      .select({ score: masteryDefaultTable.score })
      .from(masteryDefaultTable)
      .where(
        and(
          eq(masteryDefaultTable.memberId, memberId),
          eq(masteryDefaultTable.instrumentId, instrumentId),
        ),
      );
    if (deleted.length > 0 && fallback !== undefined) {
      await transaction
        .insert(masteryScoreChangeTable)
        .values({ memberId, instrumentId, songId, score: fallback.score, changedAt });
    }
    return selectDeletionOutcome(deleted.length);
  });
}

export async function deleteScoreHistoryOfMember(
  executor: DatabaseExecutor,
  memberId: string,
): Promise<void> {
  await executor
    .delete(masteryScoreChangeTable)
    .where(eq(masteryScoreChangeTable.memberId, memberId));
}

export async function deleteScoreHistoryOfSong(
  executor: DatabaseExecutor,
  songId: string,
): Promise<void> {
  await executor.delete(masteryScoreChangeTable).where(eq(masteryScoreChangeTable.songId, songId));
}
