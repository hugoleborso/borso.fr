import { and, eq, gt, inArray, lt, sql } from 'drizzle-orm';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import { accountSessionsTable, accountsTable, type SignInMethod } from './auth.schema';

export interface AccountIdentity {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
}

export interface AccountSummary extends AccountIdentity {
  readonly signInMethod: SignInMethod | null;
}

export interface GoogleAccount extends AccountIdentity {
  readonly googleSubject: string;
}

export async function runInOneTransaction<Result>(
  work: (executor: DatabaseExecutor) => Promise<Result>,
): Promise<Result> {
  return await getDatabase().transaction(work);
}

// @FollowsBlueprint repository-idempotent-upsert
export async function upsertGoogleAccount(
  account: GoogleAccount,
  now: Date,
  executor: DatabaseExecutor = getDatabase(),
): Promise<void> {
  await executor
    .insert(accountsTable)
    .values({ ...account, signInMethod: 'google', createdAt: now, updatedAt: now })
    .onConflictDoUpdate({
      target: accountsTable.id,
      set: {
        email: account.email,
        displayName: account.displayName,
        googleSubject: account.googleSubject,
        signInMethod: 'google',
        updatedAt: now,
      },
    });
}

// @FollowsBlueprint repository-query
export async function findAccountIdOfGoogleSubject(
  googleSubject: string,
  executor: DatabaseExecutor = getDatabase(),
): Promise<string | null> {
  const rows = await executor
    .select({ id: accountsTable.id })
    .from(accountsTable)
    .where(eq(accountsTable.googleSubject, googleSubject))
    .limit(1);
  return rows[0]?.id ?? null;
}

export interface AccountSession {
  readonly id: string;
  readonly accountId: string;
  readonly expiresAt: Date;
  readonly createdAt: Date;
}

export async function createSession(
  session: AccountSession,
  executor: DatabaseExecutor = getDatabase(),
): Promise<void> {
  await executor.insert(accountSessionsTable).values(session);
}

// @FollowsBlueprint repository-query
export async function findSessionAccount(
  sessionId: string,
  now: Date,
): Promise<AccountSummary | null> {
  const rows = await getDatabase()
    .select({
      id: accountsTable.id,
      email: accountsTable.email,
      displayName: accountsTable.displayName,
      signInMethod: accountsTable.signInMethod,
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

export async function purgeExpiredSessions(
  now: Date,
  executor: DatabaseExecutor = getDatabase(),
): Promise<void> {
  await executor.delete(accountSessionsTable).where(lt(accountSessionsTable.expiresAt, now));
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
export async function listAccountSummaries(
  accountIds: readonly string[],
  executor: DatabaseExecutor = getDatabase(),
): Promise<readonly AccountSummary[]> {
  if (accountIds.length === 0) return [];
  return executor
    .select({
      id: accountsTable.id,
      email: accountsTable.email,
      displayName: accountsTable.displayName,
      signInMethod: accountsTable.signInMethod,
    })
    .from(accountsTable)
    .where(inArray(accountsTable.id, [...accountIds]));
}

export async function deleteAccountSessions(
  accountId: string,
  executor: DatabaseExecutor = getDatabase(),
): Promise<void> {
  await executor.delete(accountSessionsTable).where(eq(accountSessionsTable.accountId, accountId));
}

// @FollowsBlueprint repository-query
export async function isEmailHeldByGoogleAccount(normalisedEmail: string): Promise<boolean> {
  const rows = await getDatabase()
    .select({ id: accountsTable.id })
    .from(accountsTable)
    .where(
      and(
        eq(sql`lower(trim(${accountsTable.email}))`, normalisedEmail),
        eq(accountsTable.signInMethod, 'google'),
      ),
    )
    .limit(1);
  return rows.length > 0;
}
