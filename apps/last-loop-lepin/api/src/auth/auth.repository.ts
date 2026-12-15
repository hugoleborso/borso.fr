import { and, eq, gt, inArray, lt, lte, sql } from 'drizzle-orm';
import { getDatabase } from '../database/client';
import {
  accountSessionsTable,
  accountsTable,
  passwordCredentialsTable,
  passwordSignInFailuresTable,
  type SignInMethod,
} from './auth.schema';

export interface AccountIdentity {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
}

export interface AccountSummary extends AccountIdentity {
  readonly signInMethod: SignInMethod | null;
}

// @FollowsBlueprint repository-idempotent-upsert
export async function upsertGoogleAccountIdentity(
  identity: AccountIdentity,
  now: Date,
): Promise<void> {
  await getDatabase()
    .insert(accountsTable)
    .values({ ...identity, signInMethod: 'google', createdAt: now, updatedAt: now })
    .onConflictDoUpdate({
      target: accountsTable.id,
      set: {
        email: identity.email,
        displayName: identity.displayName,
        signInMethod: 'google',
        updatedAt: now,
      },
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
export async function listAccountSummaries(
  accountIds: readonly string[],
): Promise<readonly AccountSummary[]> {
  if (accountIds.length === 0) return [];
  return getDatabase()
    .select({
      id: accountsTable.id,
      email: accountsTable.email,
      displayName: accountsTable.displayName,
      signInMethod: accountsTable.signInMethod,
    })
    .from(accountsTable)
    .where(inArray(accountsTable.id, [...accountIds]));
}

export async function deleteAccountSessions(accountId: string): Promise<void> {
  await getDatabase()
    .delete(accountSessionsTable)
    .where(eq(accountSessionsTable.accountId, accountId));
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

export interface PasswordCredential {
  readonly email: string;
  readonly accountId: string;
  readonly passwordHash: string;
  readonly mustChoosePassword: boolean;
}

// @FollowsBlueprint repository-query
export async function findPasswordCredential(
  normalisedEmail: string,
): Promise<PasswordCredential | null> {
  const rows = await getDatabase()
    .select({
      email: passwordCredentialsTable.email,
      accountId: passwordCredentialsTable.accountId,
      passwordHash: passwordCredentialsTable.passwordHash,
      mustChoosePassword: passwordCredentialsTable.mustChoosePassword,
    })
    .from(passwordCredentialsTable)
    .where(eq(passwordCredentialsTable.email, normalisedEmail))
    .limit(1);
  return rows[0] ?? null;
}

export interface NewPasswordAccount {
  readonly identity: AccountIdentity;
  readonly passwordHash: string;
}

// @FollowsBlueprint repository-write-refused-by-the-primary-key
export async function didCreatePasswordAccount(
  account: NewPasswordAccount,
  now: Date,
): Promise<boolean> {
  return getDatabase().transaction(async (transaction) => {
    const claimed = await transaction
      .insert(passwordCredentialsTable)
      .values({
        email: account.identity.email,
        accountId: account.identity.id,
        passwordHash: account.passwordHash,
        mustChoosePassword: false,
        createdAt: now,
      })
      .onConflictDoNothing({ target: passwordCredentialsTable.email })
      .returning({ email: passwordCredentialsTable.email });
    if (claimed.length === 0) return false;
    await transaction.insert(accountsTable).values({
      ...account.identity,
      signInMethod: 'password',
      createdAt: now,
      updatedAt: now,
    });
    return true;
  });
}

export interface PasswordReplacement {
  readonly email: string;
  readonly passwordHash: string;
  readonly mustChoosePassword: boolean;
}

export async function didReplacePassword(replacement: PasswordReplacement): Promise<boolean> {
  const written = await getDatabase()
    .update(passwordCredentialsTable)
    .set({
      passwordHash: replacement.passwordHash,
      mustChoosePassword: replacement.mustChoosePassword,
    })
    .where(eq(passwordCredentialsTable.email, replacement.email))
    .returning({ email: passwordCredentialsTable.email });
  return written.length > 0;
}

// @FollowsBlueprint repository-atomic-counter
export async function countSignInAttempt(
  normalisedEmail: string,
  now: Date,
  windowFloor: Date,
): Promise<number> {
  const isWindowOver = sql`${passwordSignInFailuresTable.windowStartedAt} <= ${windowFloor.toISOString()}::timestamptz`;
  const rows = await getDatabase()
    .insert(passwordSignInFailuresTable)
    .values({ email: normalisedEmail, attemptCount: 1, windowStartedAt: now })
    .onConflictDoUpdate({
      target: passwordSignInFailuresTable.email,
      set: {
        attemptCount: sql`CASE WHEN ${isWindowOver} THEN 1 ELSE ${passwordSignInFailuresTable.attemptCount} + 1 END`,
        windowStartedAt: sql`CASE WHEN ${isWindowOver} THEN ${now.toISOString()}::timestamptz ELSE ${passwordSignInFailuresTable.windowStartedAt} END`,
      },
    })
    .returning({ attemptCount: passwordSignInFailuresTable.attemptCount });
  return rows[0]?.attemptCount ?? 1;
}

export async function forgetSignInAttempts(normalisedEmail: string): Promise<void> {
  await getDatabase()
    .delete(passwordSignInFailuresTable)
    .where(eq(passwordSignInFailuresTable.email, normalisedEmail));
}

export async function purgeEndedSignInWindows(windowFloor: Date): Promise<void> {
  await getDatabase()
    .delete(passwordSignInFailuresTable)
    .where(lte(passwordSignInFailuresTable.windowStartedAt, windowFloor));
}
