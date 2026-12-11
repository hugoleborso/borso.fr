import { and, eq, gt, lt } from 'drizzle-orm';
import { getDatabase } from '../database/client';
import { accountSessionsTable, accountsTable } from './auth.schema';

export interface AccountIdentity {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
}

// @FollowsBlueprint repository-idempotent-upsert
export async function upsertAccountIdentity(identity: AccountIdentity, now: Date): Promise<void> {
  await getDatabase()
    .insert(accountsTable)
    .values({ ...identity, createdAt: now, updatedAt: now })
    .onConflictDoUpdate({
      target: accountsTable.id,
      set: { email: identity.email, displayName: identity.displayName, updatedAt: now },
    });
}

export interface AccountSession {
  readonly id: string;
  readonly accountId: string;
  readonly expiresAt: Date;
  readonly createdAt: Date;
}

export async function createSession(session: AccountSession): Promise<void> {
  await getDatabase().insert(accountSessionsTable).values(session);
}

// @FollowsBlueprint repository-query
export async function findSessionAccount(
  sessionId: string,
  now: Date,
): Promise<AccountIdentity | null> {
  const rows = await getDatabase()
    .select({
      id: accountsTable.id,
      email: accountsTable.email,
      displayName: accountsTable.displayName,
    })
    .from(accountSessionsTable)
    .innerJoin(accountsTable, eq(accountsTable.id, accountSessionsTable.accountId))
    .where(and(eq(accountSessionsTable.id, sessionId), gt(accountSessionsTable.expiresAt, now)))
    .limit(1);
  return rows[0] ?? null;
}

export async function deleteSession(sessionId: string): Promise<void> {
  await getDatabase().delete(accountSessionsTable).where(eq(accountSessionsTable.id, sessionId));
}

export async function purgeExpiredSessions(now: Date): Promise<void> {
  await getDatabase().delete(accountSessionsTable).where(lt(accountSessionsTable.expiresAt, now));
}
