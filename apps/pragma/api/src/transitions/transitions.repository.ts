import { and, eq, sql } from 'drizzle-orm';
import { getDatabase } from '../database/client';
import { type DeletionOutcome, selectDeletionOutcome } from '../helpers/persistence/deletion.core';
import {
  refuseUnseenChange,
  type SeenValues,
} from '@borso/shared/persistence/database/seen-change';

import { transitionCommentTable } from './transitions.schema';

export interface TransitionCommentRow {
  songAId: string;
  songBId: string;
  comment: string;
  updatedAt: Date;
}

// @FollowsBlueprint repository-projection
const PROJECTION = {
  songAId: transitionCommentTable.songAId,
  songBId: transitionCommentTable.songBId,
  comment: transitionCommentTable.comment,
  updatedAt: transitionCommentTable.updatedAt,
} as const;

export async function listTransitionComments(): Promise<TransitionCommentRow[]> {
  const database = getDatabase();
  return await database.select(PROJECTION).from(transitionCommentTable);
}

export async function findTransitionComment(
  songAId: string,
  songBId: string,
): Promise<TransitionCommentRow | null> {
  const database = getDatabase();
  const rows = await database
    .select(PROJECTION)
    .from(transitionCommentTable)
    .where(
      and(eq(transitionCommentTable.songAId, songAId), eq(transitionCommentTable.songBId, songBId)),
    )
    .limit(1);
  return rows[0] ?? null;
}

// @FollowsBlueprint repository-idempotent-upsert
export async function upsertTransitionComment(
  songAId: string,
  songBId: string,
  { comment, seen }: { readonly comment: string; readonly seen?: SeenValues | undefined },
  now: Date,
): Promise<void> {
  await getDatabase().transaction(async (transaction) => {
    const claimStored = async () =>
      await transaction
        .update(transitionCommentTable)
        .set({ comment: sql`${transitionCommentTable.comment}` })
        .where(
          and(
            eq(transitionCommentTable.songAId, songAId),
            eq(transitionCommentTable.songBId, songBId),
          ),
        )
        .returning({ comment: transitionCommentTable.comment });
    const target = [transitionCommentTable.songAId, transitionCommentTable.songBId];
    const values = { songAId, songBId, comment };
    let [stored] = await claimStored();
    if (stored === undefined) {
      refuseUnseenChange(seen, { comment }, { comment: null });
      const first = await transaction
        .insert(transitionCommentTable)
        .values(values)
        .onConflictDoNothing({ target })
        .returning({ id: transitionCommentTable.id });
      if (first.length > 0) return;
      [stored] = await claimStored();
    }
    refuseUnseenChange(seen, { comment }, stored ?? { comment: null });
    await transaction
      .insert(transitionCommentTable)
      .values(values)
      .onConflictDoUpdate({ target, set: { comment, updatedAt: now } });
  });
}

export async function deleteTransitionComment(
  songAId: string,
  songBId: string,
): Promise<DeletionOutcome> {
  const database = getDatabase();
  const deleted = await database
    .delete(transitionCommentTable)
    .where(
      and(eq(transitionCommentTable.songAId, songAId), eq(transitionCommentTable.songBId, songBId)),
    )
    .returning({ id: transitionCommentTable.id });
  return selectDeletionOutcome(deleted.length);
}
