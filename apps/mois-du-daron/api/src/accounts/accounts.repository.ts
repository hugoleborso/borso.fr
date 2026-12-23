import { and, eq, sql } from 'drizzle-orm';
import { type Database, getDatabase } from '../database/client';
import { authAccountTable, authSessionTable } from '../database/schema';
import { accountAttemptTable } from './accounts.schema';

const PASSWORD_PROVIDER_ID = 'credential';

export function lendAccountHandlingDatabase(): Database {
  return getDatabase();
}

// @FollowsBlueprint repository-atomic-counter
export async function countAccountAttempt(
  bucketKey: string,
  now: Date,
  windowFloor: Date,
): Promise<number> {
  const isWindowOver = sql`${accountAttemptTable.windowStartedAt} <= ${windowFloor.toISOString()}::timestamptz`;
  const [row] = await getDatabase()
    .insert(accountAttemptTable)
    .values({ bucketKey, count: 1, windowStartedAt: now })
    .onConflictDoUpdate({
      target: accountAttemptTable.bucketKey,
      set: {
        count: sql`CASE WHEN ${isWindowOver} THEN 1 ELSE ${accountAttemptTable.count} + 1 END`,
        windowStartedAt: sql`CASE WHEN ${isWindowOver} THEN ${now.toISOString()}::timestamptz ELSE ${accountAttemptTable.windowStartedAt} END`,
      },
    })
    .returning({ count: accountAttemptTable.count });
  if (row === undefined) throw new Error('account_attempt upsert returned no row');
  return row.count;
}

// @FollowsBlueprint repository-owned-transaction
export async function didReplacePassword(
  memberId: string,
  passwordHash: string,
  now: Date,
): Promise<boolean> {
  return await getDatabase().transaction(async (executor) => {
    const replaced = await executor
      .update(authAccountTable)
      .set({ password: passwordHash, updatedAt: now })
      .where(
        and(
          eq(authAccountTable.userId, memberId),
          eq(authAccountTable.providerId, PASSWORD_PROVIDER_ID),
        ),
      )
      .returning({ id: authAccountTable.id });
    await executor.delete(authSessionTable).where(eq(authSessionTable.userId, memberId));
    return replaced.length > 0;
  });
}
