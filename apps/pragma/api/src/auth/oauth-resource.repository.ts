import { randomUUID } from 'node:crypto';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { authOAuthResourceTable } from '@borso/shared/account-handling/account-handling-schema';

// @FollowsBlueprint repository-idempotent-upsert
export async function ensureOAuthResource(
  database: PostgresJsDatabase<Record<string, unknown>>,
  identifier: string,
  name: string,
  now: Date = new Date(),
): Promise<void> {
  await database
    .insert(authOAuthResourceTable)
    .values({ id: randomUUID(), identifier, name, createdAt: now, updatedAt: now })
    .onConflictDoNothing();
}
