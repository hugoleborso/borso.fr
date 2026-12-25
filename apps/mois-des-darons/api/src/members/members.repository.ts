import { and, asc, eq, isNull } from 'drizzle-orm';
import { getDatabase } from '../database/client';
import { authUserTable } from '../database/schema';

export type MemberRow = Pick<
  typeof authUserTable.$inferSelect,
  'id' | 'name' | 'username' | 'goalPoints' | 'isAdmin' | 'photoKey'
>;

function selectMembers() {
  return getDatabase()
    .select({
      id: authUserTable.id,
      name: authUserTable.name,
      username: authUserTable.username,
      goalPoints: authUserTable.goalPoints,
      isAdmin: authUserTable.isAdmin,
      photoKey: authUserTable.photoKey,
    })
    .from(authUserTable);
}

// @FollowsBlueprint repository-query
export async function findMemberRow(memberId: string): Promise<MemberRow | null> {
  const [row] = await selectMembers().where(eq(authUserTable.id, memberId));
  return row ?? null;
}

export async function listMemberRows(): Promise<MemberRow[]> {
  return await selectMembers().orderBy(asc(authUserTable.createdAt), asc(authUserTable.id));
}

export async function updateGoal(memberId: string, goalPoints: number, now: Date): Promise<void> {
  await getDatabase()
    .update(authUserTable)
    .set({ goalPoints, updatedAt: now })
    .where(eq(authUserTable.id, memberId));
}

export async function didSaveMissingGoal(
  memberId: string,
  goalPoints: number,
  now: Date,
): Promise<boolean> {
  const rows = await getDatabase()
    .update(authUserTable)
    .set({ goalPoints, updatedAt: now })
    .where(and(eq(authUserTable.id, memberId), isNull(authUserTable.goalPoints)))
    .returning({ id: authUserTable.id });
  return rows.length > 0;
}

export async function updatePortrait(memberId: string, photoKey: string, now: Date): Promise<void> {
  await getDatabase()
    .update(authUserTable)
    .set({ photoKey, updatedAt: now })
    .where(eq(authUserTable.id, memberId));
}

export async function updateAdminRight(
  memberId: string,
  isAdmin: boolean,
  now: Date,
): Promise<void> {
  await getDatabase()
    .update(authUserTable)
    .set({ isAdmin, updatedAt: now })
    .where(eq(authUserTable.id, memberId));
}
