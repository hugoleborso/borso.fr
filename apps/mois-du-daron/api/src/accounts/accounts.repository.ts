import { sql } from 'drizzle-orm';
import { type Database, getDatabase } from '../database/client';
import { accountAttemptTable } from './accounts.schema';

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
