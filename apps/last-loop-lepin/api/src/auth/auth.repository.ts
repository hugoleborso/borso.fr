import { randomUUID } from 'node:crypto';
import { and, eq, exists, inArray, lt } from 'drizzle-orm';
import {
  authAccountTable,
  authSessionTable,
} from '@borso/shared/account-handling/account-handling-schema';
import { type Database, type DatabaseExecutor, getDatabase } from '../database/client';
import {
  accountsTable,
  authUserTable,
  GOOGLE_PROVIDER_ID,
  PASSWORD_PROVIDER_ID,
} from './auth.schema';

export interface AccountIdentity {
  readonly id: string;
  readonly email: string;
  readonly displayName: string;
}

export interface AccountSignInRow extends AccountIdentity {
  readonly hasGoogleSignIn: boolean;
  readonly hasPasswordSignIn: boolean;
}

export function readAccountDatabase(): Database {
  return getDatabase();
}

export async function runInOneTransaction<Result>(
  work: (executor: DatabaseExecutor) => Promise<Result>,
): Promise<Result> {
  return await getDatabase().transaction(work);
}

export interface GoogleSignInOwner {
  readonly accountId: string;
  readonly signInId: string;
}

// @FollowsBlueprint repository-query
export async function findGoogleSubjectOwner(
  googleSubject: string,
  executor: DatabaseExecutor = getDatabase(),
): Promise<GoogleSignInOwner | null> {
  const rows = await executor
    .select({ accountId: authAccountTable.userId, signInId: authAccountTable.id })
    .from(authAccountTable)
    .where(
      and(
        eq(authAccountTable.providerId, GOOGLE_PROVIDER_ID),
        eq(authAccountTable.accountId, googleSubject),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}

// @FollowsBlueprint repository-query
export async function findEmailHolder(
  normalisedEmail: string,
  executor: DatabaseExecutor = getDatabase(),
): Promise<string | null> {
  const rows = await executor
    .select({ id: authUserTable.id })
    .from(authUserTable)
    .where(eq(authUserTable.email, normalisedEmail))
    .limit(1);
  return rows[0]?.id ?? null;
}

export interface SignInUser {
  readonly id: string;
  readonly normalisedEmail: string;
  readonly displayName: string;
}

export async function didRefreshSignInUser(
  executor: DatabaseExecutor,
  user: SignInUser,
  now: Date,
): Promise<boolean> {
  const written = await executor
    .update(authUserTable)
    .set({
      name: user.displayName,
      email: user.normalisedEmail,
      mustChoosePassword: false,
      updatedAt: now,
    })
    .where(eq(authUserTable.id, user.id))
    .returning({ id: authUserTable.id });
  return written.length > 0;
}

// @FollowsBlueprint repository-write-refused-by-the-primary-key
export async function didInsertSignInUser(
  executor: DatabaseExecutor,
  user: SignInUser,
  now: Date,
): Promise<boolean> {
  const inserted = await executor
    .insert(authUserTable)
    .values({
      id: user.id,
      name: user.displayName,
      email: user.normalisedEmail,
      emailVerified: false,
      mustChoosePassword: false,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoNothing()
    .returning({ id: authUserTable.id });
  return inserted.length > 0;
}

export async function deleteSignInUser(
  executor: DatabaseExecutor,
  accountId: string,
): Promise<void> {
  await executor.delete(authUserTable).where(eq(authUserTable.id, accountId));
}

export interface GoogleSignIn {
  readonly accountId: string;
  readonly googleSubject: string;
}

export async function insertGoogleSignIn(
  executor: DatabaseExecutor,
  signIn: GoogleSignIn,
  now: Date,
): Promise<void> {
  await executor.insert(authAccountTable).values({
    id: randomUUID(),
    accountId: signIn.googleSubject,
    providerId: GOOGLE_PROVIDER_ID,
    userId: signIn.accountId,
    createdAt: now,
    updatedAt: now,
  });
}

export async function insertAccountIdentity(
  executor: DatabaseExecutor,
  identity: AccountIdentity,
  now: Date,
): Promise<void> {
  await executor.insert(accountsTable).values({ ...identity, createdAt: now, updatedAt: now });
}

// @FollowsBlueprint repository-idempotent-upsert
export async function upsertAccountIdentity(
  executor: DatabaseExecutor,
  identity: AccountIdentity,
  now: Date,
): Promise<void> {
  await executor
    .insert(accountsTable)
    .values({ ...identity, createdAt: now, updatedAt: now })
    .onConflictDoUpdate({
      target: accountsTable.id,
      set: { email: identity.email, displayName: identity.displayName, updatedAt: now },
    });
}

// @FollowsBlueprint repository-query
export async function findSessionExpiry(sessionToken: string): Promise<Date | null> {
  const rows = await getDatabase()
    .select({ expiresAt: authSessionTable.expiresAt })
    .from(authSessionTable)
    .where(eq(authSessionTable.token, sessionToken))
    .limit(1);
  return rows[0]?.expiresAt ?? null;
}

export async function deleteSessionOfToken(sessionToken: string): Promise<void> {
  await getDatabase().delete(authSessionTable).where(eq(authSessionTable.token, sessionToken));
}

export async function purgeExpiredSessions(now: Date): Promise<void> {
  await getDatabase().delete(authSessionTable).where(lt(authSessionTable.expiresAt, now));
}

export async function deleteAccountSessions(
  accountId: string,
  executor: DatabaseExecutor = getDatabase(),
): Promise<void> {
  await executor.delete(authSessionTable).where(eq(authSessionTable.userId, accountId));
}

export interface AccountProfile {
  readonly birthDate: string | null;
  readonly emergencyContactName: string | null;
  readonly emergencyContactPhone: string | null;
  readonly phone: string | null;
  readonly licenceOrPpsNumber: string | null;
}

export async function findAccountProfileForUpdate(
  executor: DatabaseExecutor,
  accountId: string,
): Promise<AccountProfile | null> {
  const [claimed] = await executor
    .select({
      birthDate: accountsTable.birthDate,
      emergencyContactName: accountsTable.emergencyContactName,
      emergencyContactPhone: accountsTable.emergencyContactPhone,
      phone: accountsTable.phone,
      licenceOrPpsNumber: accountsTable.licenceOrPpsNumber,
    })
    .from(accountsTable)
    .where(eq(accountsTable.id, accountId))
    .for('update');
  return claimed ?? null;
}

export async function updateAccountProfile(
  executor: DatabaseExecutor,
  accountId: string,
  change: Partial<AccountProfile>,
  now: Date,
): Promise<void> {
  await executor
    .update(accountsTable)
    .set({ ...change, updatedAt: now })
    .where(eq(accountsTable.id, accountId));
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

function hasSignInOf(providerId: string) {
  return exists(
    getDatabase()
      .select({ id: authAccountTable.id })
      .from(authAccountTable)
      .where(
        and(
          eq(authAccountTable.userId, accountsTable.id),
          eq(authAccountTable.providerId, providerId),
        ),
      ),
  ).mapWith(Boolean);
}

// @FollowsBlueprint repository-query
export async function listAccountSignInRows(
  accountIds: readonly string[],
  executor: DatabaseExecutor = getDatabase(),
): Promise<readonly AccountSignInRow[]> {
  if (accountIds.length === 0) return [];
  return executor
    .select({
      id: accountsTable.id,
      email: accountsTable.email,
      displayName: accountsTable.displayName,
      hasGoogleSignIn: hasSignInOf(GOOGLE_PROVIDER_ID),
      hasPasswordSignIn: hasSignInOf(PASSWORD_PROVIDER_ID),
    })
    .from(accountsTable)
    .where(inArray(accountsTable.id, [...accountIds]));
}

// @FollowsBlueprint repository-query
export async function isEmailHeldByGoogleAccount(normalisedEmail: string): Promise<boolean> {
  const rows = await getDatabase()
    .select({ id: authUserTable.id })
    .from(authUserTable)
    .innerJoin(authAccountTable, eq(authAccountTable.userId, authUserTable.id))
    .where(
      and(
        eq(authUserTable.email, normalisedEmail),
        eq(authAccountTable.providerId, GOOGLE_PROVIDER_ID),
      ),
    )
    .limit(1);
  return rows.length > 0;
}
