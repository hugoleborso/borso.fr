import { and, eq, isNull, lte } from 'drizzle-orm';
import { getDatabase } from '../database/client';
import { authUserTable, successTable } from '../database/schema';
import type { Entrant } from './ranking.core';
import type { ValidSuccess } from './scored-success.core';

// @FollowsBlueprint repository-query
export async function listValidSuccessRows(declaredUntil: Date): Promise<ValidSuccess[]> {
  return await getDatabase()
    .select({
      taskId: successTable.taskId,
      memberId: successTable.memberId,
      memberPseudo: authUserTable.name,
      goalPoints: authUserTable.goalPoints,
      photoKey: authUserTable.photoKey,
      declaredAt: successTable.declaredAt,
    })
    .from(successTable)
    .innerJoin(authUserTable, eq(authUserTable.id, successTable.memberId))
    .where(and(isNull(successTable.refusedAt), lte(successTable.declaredAt, declaredUntil)));
}

export async function listEntrantRows(): Promise<Entrant[]> {
  return await getDatabase()
    .select({
      id: authUserTable.id,
      pseudo: authUserTable.name,
      goalPoints: authUserTable.goalPoints,
      photoKey: authUserTable.photoKey,
    })
    .from(authUserTable);
}
