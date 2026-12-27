import {
  DEFAULT_IMPROVEMENT_KIND,
  IMPROVEMENT_STATUSES,
  type ImprovementKind,
  type ImprovementStatus,
  resolveImprovementKind,
} from '@domain/improvement.core';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { getDatabase } from '../database/client';
import { type DeletionOutcome, selectDeletionOutcome } from '../helpers/persistence/deletion.core';
import {
  refuseUnseenChange,
  type SeenValues,
} from '@borso/shared/persistence/database/seen-change';
import { selectWrittenRow, type WrittenRow } from '../helpers/persistence/written-row.utils';
import type { ImprovementVoteRecord } from './improvements.core';
import { improvementTable, improvementVoteTable } from './improvements.schema';

const improvementStatusSchema = z.enum(IMPROVEMENT_STATUSES);

export interface ImprovementRow {
  id: string;
  title: string;
  details: string;
  status: ImprovementStatus;
  kind: ImprovementKind;
  authorMemberId: string;
  createdAt: Date;
}

export interface ImprovementPersistedShape {
  title?: string;
  details?: string;
  status?: ImprovementStatus;
  kind?: ImprovementKind;
}

interface ImprovementInsertShape extends ImprovementPersistedShape {
  id: string | undefined;
  authorMemberId: string;
  createdAt: Date;
}

// @FollowsBlueprint repository-projection
const PROJECTION = {
  id: improvementTable.id,
  title: improvementTable.title,
  details: improvementTable.details,
  status: improvementTable.status,
  kind: improvementTable.kind,
  authorMemberId: improvementTable.authorMemberId,
  createdAt: improvementTable.createdAt,
} as const;

function toImprovementRow(row: {
  id: string;
  title: string;
  details: string;
  status: string;
  kind: string | null;
  authorMemberId: string;
  createdAt: Date;
}): ImprovementRow {
  return {
    ...row,
    status: improvementStatusSchema.parse(row.status),
    kind: resolveImprovementKind(row.kind),
  };
}

const DEFAULT_STATUS: ImprovementStatus = 'idea';

export async function listImprovements(): Promise<ImprovementRow[]> {
  const database = getDatabase();
  const rows = await database.select(PROJECTION).from(improvementTable);
  return rows.map(toImprovementRow);
}

export async function findImprovementById(id: string): Promise<ImprovementRow | null> {
  const database = getDatabase();
  const rows = await database
    .select(PROJECTION)
    .from(improvementTable)
    .where(eq(improvementTable.id, id))
    .limit(1);
  return rows[0] === undefined ? null : toImprovementRow(rows[0]);
}

// @FollowsBlueprint repository-idempotent-upsert
export async function insertImprovement(
  values: ImprovementInsertShape,
): Promise<WrittenRow<ImprovementRow>> {
  const database = getDatabase();
  const [row] = await database
    .insert(improvementTable)
    .values({
      id: values.id,
      title: values.title ?? '',
      details: values.details ?? '',
      status: values.status ?? DEFAULT_STATUS,
      kind: values.kind ?? DEFAULT_IMPROVEMENT_KIND,
      authorMemberId: values.authorMemberId,
      createdAt: values.createdAt,
    })
    .onConflictDoNothing({ target: improvementTable.id })
    .returning(PROJECTION);
  return await selectWrittenRow(
    row === undefined ? undefined : toImprovementRow(row),
    async () => await findImprovementById(values.id ?? ''),
  );
}

export async function updateImprovement(
  id: string,
  updates: ImprovementPersistedShape,
  seen?: SeenValues,
): Promise<ImprovementRow | null> {
  return await getDatabase().transaction(async (executor) => {
    const [stored] = await executor
      .update(improvementTable)
      .set({ title: sql`${improvementTable.title}` })
      .where(eq(improvementTable.id, id))
      .returning(PROJECTION);
    refuseUnseenChange(seen, updates, stored === undefined ? {} : toImprovementRow(stored));
    const [row] = await executor
      .update(improvementTable)
      .set(updates)
      .where(eq(improvementTable.id, id))
      .returning(PROJECTION);
    return row === undefined ? null : toImprovementRow(row);
  });
}

export async function deleteImprovement(id: string): Promise<DeletionOutcome> {
  return await getDatabase().transaction(async (transaction) => {
    const deleted = await transaction
      .delete(improvementTable)
      .where(eq(improvementTable.id, id))
      .returning({ id: improvementTable.id });
    await transaction
      .delete(improvementVoteTable)
      .where(eq(improvementVoteTable.improvementId, id));
    return selectDeletionOutcome(deleted.length);
  });
}

export async function listVotes(): Promise<ImprovementVoteRecord[]> {
  const database = getDatabase();
  return await database
    .select({
      improvementId: improvementVoteTable.improvementId,
      memberId: improvementVoteTable.memberId,
    })
    .from(improvementVoteTable);
}

export async function listVotesForImprovement(
  improvementId: string,
): Promise<ImprovementVoteRecord[]> {
  const database = getDatabase();
  return await database
    .select({
      improvementId: improvementVoteTable.improvementId,
      memberId: improvementVoteTable.memberId,
    })
    .from(improvementVoteTable)
    .where(eq(improvementVoteTable.improvementId, improvementId));
}

// @FollowsBlueprint repository-owned-transaction-losing-a-race-quietly
export async function didUpsertVote(
  improvementId: string,
  memberId: string,
  castAt: Date,
): Promise<boolean> {
  return await getDatabase().transaction(async (transaction) => {
    const locked = await transaction
      .select({ id: improvementTable.id })
      .from(improvementTable)
      .where(eq(improvementTable.id, improvementId))
      .for('update');
    if (locked.length === 0) return false;
    await transaction
      .insert(improvementVoteTable)
      .values({ improvementId, memberId, castAt })
      .onConflictDoUpdate({
        target: [improvementVoteTable.improvementId, improvementVoteTable.memberId],
        set: { castAt },
      });
    return true;
  });
}

export async function deleteVote(improvementId: string, memberId: string): Promise<void> {
  const database = getDatabase();
  await database
    .delete(improvementVoteTable)
    .where(
      and(
        eq(improvementVoteTable.improvementId, improvementId),
        eq(improvementVoteTable.memberId, memberId),
      ),
    );
}
