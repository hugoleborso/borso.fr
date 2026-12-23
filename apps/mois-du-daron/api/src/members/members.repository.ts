import { eq } from 'drizzle-orm';
import { getDatabase } from '../database/client';
import { authUserTable } from '../database/schema';

export type MemberRow = Pick<
  typeof authUserTable.$inferSelect,
  'id' | 'name' | 'username' | 'goalPoints' | 'isAdmin' | 'photoKey'
>;

// @FollowsBlueprint repository-query
export async function findMemberRow(memberId: string): Promise<MemberRow | null> {
  const [row] = await getDatabase()
    .select({
      id: authUserTable.id,
      name: authUserTable.name,
      username: authUserTable.username,
      goalPoints: authUserTable.goalPoints,
      isAdmin: authUserTable.isAdmin,
      photoKey: authUserTable.photoKey,
    })
    .from(authUserTable)
    .where(eq(authUserTable.id, memberId));
  return row ?? null;
}

export async function updateGoal(memberId: string, goalPoints: number, now: Date): Promise<void> {
  await getDatabase()
    .update(authUserTable)
    .set({ goalPoints, updatedAt: now })
    .where(eq(authUserTable.id, memberId));
}

export async function updatePortrait(memberId: string, photoKey: string, now: Date): Promise<void> {
  await getDatabase()
    .update(authUserTable)
    .set({ photoKey, updatedAt: now })
    .where(eq(authUserTable.id, memberId));
}
