import { and, eq, gt, inArray, lt } from 'drizzle-orm';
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

export interface AccountProfile {
  readonly birthDate: string | null;
  readonly emergencyContactName: string | null;
  readonly emergencyContactPhone: string | null;
  readonly phone: string | null;
  readonly licenceOrPpsNumber: string | null;
}

export async function didUpdateAccountProfile(
  accountId: string,
  profile: AccountProfile,
  now: Date,
): Promise<boolean> {
  const written = await getDatabase()
    .update(accountsTable)
    .set({ ...profile, updatedAt: now })
    .where(eq(accountsTable.id, accountId))
    .returning({ id: accountsTable.id });
  return written.length > 0;
}

export interface AccountWithProfile extends AccountIdentity, AccountProfile {}

// @FollowsBlueprint repository-query
export async function findAccountWithProfile(
  accountId: string,
): Promise<AccountWithProfile | null> {
  const rows = await getDatabase()
    .select({
      id: accountsTable.id,
      email: accountsTable.email,
      displayName: accountsTable.displayName,
      birthDate: accountsTable.birthDate,
      emergencyContactName: accountsTable.emergencyContactName,
      emergencyContactPhone: accountsTable.emergencyContactPhone,
      phone: accountsTable.phone,
      licenceOrPpsNumber: accountsTable.licenceOrPpsNumber,
    })
    .from(accountsTable)
    .where(eq(accountsTable.id, accountId))
    .limit(1);
  return rows[0] ?? null;
}

// @FollowsBlueprint repository-query
export async function listAccountIdentities(
  accountIds: readonly string[],
): Promise<readonly AccountIdentity[]> {
  if (accountIds.length === 0) return [];
  return getDatabase()
    .select({
      id: accountsTable.id,
      email: accountsTable.email,
      displayName: accountsTable.displayName,
    })
    .from(accountsTable)
    .where(inArray(accountsTable.id, [...accountIds]));
}
