import { randomUUID } from 'node:crypto';
import { and, eq, inArray, lte, sql } from 'drizzle-orm';
import { authAccountTable } from '@borso/shared/account-handling/account-handling-schema';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import { authUserTable, PASSWORD_PROVIDER_ID, passwordSignInFailuresTable } from './auth.schema';

export interface PasswordCredential {
  readonly signInId: string;
  readonly accountId: string;
  readonly passwordHash: string;
  readonly mustChoosePassword: boolean;
}

const isPasswordSignIn = eq(authAccountTable.providerId, PASSWORD_PROVIDER_ID);

// @FollowsBlueprint repository-query
export async function findPasswordCredential(
  normalisedEmail: string,
): Promise<PasswordCredential | null> {
  const rows = await getDatabase()
    .select({
      signInId: authAccountTable.id,
      accountId: authUserTable.id,
      passwordHash: authAccountTable.password,
      mustChoosePassword: authUserTable.mustChoosePassword,
    })
    .from(authUserTable)
    .innerJoin(
      authAccountTable,
      and(eq(authAccountTable.userId, authUserTable.id), isPasswordSignIn),
    )
    .where(eq(authUserTable.email, normalisedEmail))
    .limit(1);
  const [row] = rows;
  if (row === undefined) return null;
  const { passwordHash } = row;
  if (passwordHash === null) return null;
  return { ...row, passwordHash };
}

export interface PasswordSignIn {
  readonly accountId: string;
  readonly passwordHash: string;
}

export async function insertPasswordSignIn(
  executor: DatabaseExecutor,
  signIn: PasswordSignIn,
  now: Date,
): Promise<void> {
  await executor.insert(authAccountTable).values({
    id: randomUUID(),
    accountId: signIn.accountId,
    providerId: PASSWORD_PROVIDER_ID,
    userId: signIn.accountId,
    password: signIn.passwordHash,
    createdAt: now,
    updatedAt: now,
  });
}

export async function deletePasswordCredential(
  executor: DatabaseExecutor,
  accountId: string,
): Promise<string | null> {
  const deleted = await executor
    .delete(authAccountTable)
    .where(and(eq(authAccountTable.userId, accountId), isPasswordSignIn))
    .returning({ accountId: authAccountTable.userId });
  return deleted[0]?.accountId ?? null;
}

export interface PasswordReplacement {
  readonly email: string;
  readonly passwordHash: string;
  readonly mustChoosePassword: boolean;
}

async function writePasswordReplacement(
  executor: DatabaseExecutor,
  replacement: PasswordReplacement,
  credentialCondition: ReturnType<typeof and>,
): Promise<string | null> {
  const holder = executor
    .select({ id: authUserTable.id })
    .from(authUserTable)
    .where(eq(authUserTable.email, replacement.email));
  const written = await executor
    .update(authAccountTable)
    .set({ password: replacement.passwordHash })
    .where(and(isPasswordSignIn, inArray(authAccountTable.userId, holder), credentialCondition))
    .returning({ accountId: authAccountTable.userId });
  const accountId = written[0]?.accountId;
  if (accountId === undefined) return null;
  await executor
    .update(authUserTable)
    .set({ mustChoosePassword: replacement.mustChoosePassword })
    .where(eq(authUserTable.id, accountId));
  return accountId;
}

export async function replacePassword(
  executor: DatabaseExecutor,
  replacement: PasswordReplacement,
): Promise<string | null> {
  return writePasswordReplacement(executor, replacement, undefined);
}

export interface VerifiedPasswordReplacement extends PasswordReplacement {
  readonly verifiedPasswordHash: string;
}

export async function replaceVerifiedPassword(
  executor: DatabaseExecutor,
  replacement: VerifiedPasswordReplacement,
): Promise<string | null> {
  return writePasswordReplacement(
    executor,
    replacement,
    eq(authAccountTable.password, replacement.verifiedPasswordHash),
  );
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

export async function forgetSignInAttempts(
  normalisedEmail: string,
  executor: DatabaseExecutor = getDatabase(),
): Promise<void> {
  await executor
    .delete(passwordSignInFailuresTable)
    .where(eq(passwordSignInFailuresTable.email, normalisedEmail));
}

export async function purgeEndedSignInWindows(windowFloor: Date): Promise<void> {
  await getDatabase()
    .delete(passwordSignInFailuresTable)
    .where(lte(passwordSignInFailuresTable.windowStartedAt, windowFloor));
}
