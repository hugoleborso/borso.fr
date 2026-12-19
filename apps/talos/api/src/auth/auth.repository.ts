import {
  authPasskeyTable,
  authVerificationTable,
} from '@borso/shared/account-handling/account-handling-schema';
import { asc, count, eq, lt, sql } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { getDatabase } from '../database/client';
import { authAttemptTable, authUserTable } from './auth.schema';

type AuthDatabase = ReturnType<typeof getDatabase>;
export type AuthExecutor = AuthDatabase | Parameters<Parameters<AuthDatabase['transaction']>[0]>[0];

export type PasskeyRow = typeof authPasskeyTable.$inferSelect;
export type VerificationRow = typeof authVerificationTable.$inferSelect;
export type AttemptRow = typeof authAttemptTable.$inferSelect;
export type NewUserRow = Pick<typeof authUserTable.$inferInsert, 'id' | 'name' | 'login'>;

// @FollowsBlueprint repository-owned-transaction
export async function runInAuthTransaction<Outcome>(
  work: (executor: AuthExecutor) => Promise<Outcome>,
): Promise<Outcome> {
  return await getDatabase().transaction(work);
}

export function readAccountHandlingDatabase(): PostgresJsDatabase<Record<string, unknown>> {
  return getDatabase();
}

// @FollowsBlueprint repository-idempotent-upsert
export async function insertUserIfMissing(user: NewUserRow, now: Date): Promise<void> {
  await getDatabase()
    .insert(authUserTable)
    .values({ ...user, emailVerified: false, createdAt: now, updatedAt: now })
    .onConflictDoNothing();
}

// @FollowsBlueprint repository-query
export async function listPasskeys(): Promise<PasskeyRow[]> {
  return await getDatabase()
    .select()
    .from(authPasskeyTable)
    .orderBy(asc(authPasskeyTable.createdAt), asc(authPasskeyTable.id));
}

export async function countPasskeys(): Promise<number> {
  const rows = await getDatabase().select({ total: count() }).from(authPasskeyTable);
  return rows[0]?.total ?? 0;
}

export async function findPasskeyByCredentialId(credentialId: string): Promise<PasskeyRow | null> {
  const rows = await getDatabase()
    .select()
    .from(authPasskeyTable)
    .where(eq(authPasskeyTable.credentialID, credentialId))
    .limit(1);
  return rows[0] ?? null;
}

export async function listPasskeyIdsForUpdate(executor: AuthExecutor): Promise<string[]> {
  const rows = await executor
    .select({ id: authPasskeyTable.id })
    .from(authPasskeyTable)
    .for('update');
  return rows.map((row) => row.id);
}

export async function deletePasskey(executor: AuthExecutor, id: string): Promise<void> {
  await executor.delete(authPasskeyTable).where(eq(authPasskeyTable.id, id));
}

export async function updatePasskeyCounter(credentialId: string, counter: number): Promise<void> {
  await getDatabase()
    .update(authPasskeyTable)
    .set({ counter })
    .where(eq(authPasskeyTable.credentialID, credentialId));
}

export async function insertVerification(values: VerificationRow): Promise<void> {
  await getDatabase().insert(authVerificationTable).values(values);
}

export async function takeVerification(identifier: string): Promise<VerificationRow | null> {
  const deleted = await getDatabase()
    .delete(authVerificationTable)
    .where(eq(authVerificationTable.identifier, identifier))
    .returning();
  return deleted[0] ?? null;
}

export async function deleteExpiredVerifications(now: Date): Promise<void> {
  await getDatabase().delete(authVerificationTable).where(lt(authVerificationTable.expiresAt, now));
}

// @FollowsBlueprint repository-atomic-counter
export async function incrementAttempt(
  ipHash: string,
  now: Date,
  windowFloor: Date,
): Promise<AttemptRow> {
  const isWindowExpired = sql`${authAttemptTable.windowStartedAt} <= ${windowFloor.toISOString()}::timestamptz`;
  const rows = await getDatabase()
    .insert(authAttemptTable)
    .values({ ipHash, attempts: 1, windowStartedAt: now })
    .onConflictDoUpdate({
      target: authAttemptTable.ipHash,
      set: {
        attempts: sql`CASE WHEN ${isWindowExpired} THEN 1 ELSE ${authAttemptTable.attempts} + 1 END`,
        windowStartedAt: sql`CASE WHEN ${isWindowExpired} THEN ${now.toISOString()}::timestamptz ELSE ${authAttemptTable.windowStartedAt} END`,
      },
    })
    .returning();
  const row = rows[0];
  if (row === undefined) throw new Error('auth_attempt upsert returned no row');
  return row;
}
