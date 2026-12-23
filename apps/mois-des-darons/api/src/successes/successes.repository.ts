import { and, desc, eq, isNull } from 'drizzle-orm';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import { authUserTable, memberTaskTable, successTable } from '../database/schema';
import type { StoredSuccess } from './success-view.core';

type NewSuccessRow = typeof successTable.$inferInsert;
type MemberTaskRow = typeof memberTaskTable.$inferInsert;

export interface SuccessRefusal {
  readonly refusedAt: Date;
  readonly refusedBy: string;
  readonly refusalReason: string;
}

function selectSuccessesWithAuthor() {
  return getDatabase()
    .select({
      id: successTable.id,
      taskId: successTable.taskId,
      memberId: successTable.memberId,
      memberPseudo: authUserTable.name,
      memberPhotoKey: authUserTable.photoKey,
      declaredAt: successTable.declaredAt,
      proofKey: successTable.proofKey,
      isProofAdminsOnly: successTable.isProofAdminsOnly,
      refusalReason: successTable.refusalReason,
    })
    .from(successTable)
    .innerJoin(authUserTable, eq(authUserTable.id, successTable.memberId));
}

// @FollowsBlueprint repository-query
export async function listSuccessRows(): Promise<StoredSuccess[]> {
  return await selectSuccessesWithAuthor().orderBy(
    desc(successTable.declaredAt),
    desc(successTable.id),
  );
}

export async function findSuccessRow(successId: string): Promise<StoredSuccess | null> {
  const [row] = await selectSuccessesWithAuthor().where(eq(successTable.id, successId));
  return row ?? null;
}

// @FollowsBlueprint repository-owned-transaction
export async function runDeclarationTransaction<Result>(
  work: (executor: DatabaseExecutor) => Promise<Result>,
): Promise<Result> {
  return await getDatabase().transaction(work);
}

export async function touchMemberTask(
  executor: DatabaseExecutor,
  memberTask: MemberTaskRow,
): Promise<void> {
  await executor
    .insert(memberTaskTable)
    .values(memberTask)
    .onConflictDoUpdate({
      target: [memberTaskTable.taskId, memberTaskTable.memberId],
      set: { touchedAt: memberTask.touchedAt },
    });
}

export async function listValidDeclarations(
  executor: DatabaseExecutor,
  taskId: string,
  memberId: string,
): Promise<Date[]> {
  const rows = await executor
    .select({ declaredAt: successTable.declaredAt })
    .from(successTable)
    .where(
      and(
        eq(successTable.taskId, taskId),
        eq(successTable.memberId, memberId),
        isNull(successTable.refusedAt),
      ),
    );
  return rows.map((row) => row.declaredAt);
}

export async function insertSuccess(
  executor: DatabaseExecutor,
  success: NewSuccessRow,
): Promise<void> {
  await executor.insert(successTable).values(success);
}

export async function didRefuseSuccess(
  successId: string,
  refusal: SuccessRefusal,
): Promise<boolean> {
  const refused = await getDatabase()
    .update(successTable)
    .set(refusal)
    .where(and(eq(successTable.id, successId), isNull(successTable.refusedAt)))
    .returning({ id: successTable.id });
  return refused.length > 0;
}
