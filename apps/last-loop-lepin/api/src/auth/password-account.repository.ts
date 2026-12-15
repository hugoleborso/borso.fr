import { and, eq, lte, sql } from 'drizzle-orm';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import type { AccountIdentity } from './auth.repository';
import {
  accountsTable,
  passwordCredentialsTable,
  passwordSignInFailuresTable,
} from './auth.schema';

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
export async function didClaimPasswordCredential(
  executor: DatabaseExecutor,
  account: NewPasswordAccount,
  now: Date,
): Promise<boolean> {
  const claimed = await executor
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
  return claimed.length > 0;
}

export async function insertPasswordAccount(
  executor: DatabaseExecutor,
  identity: AccountIdentity,
  now: Date,
): Promise<void> {
  await executor
    .insert(accountsTable)
    .values({ ...identity, signInMethod: 'password', createdAt: now, updatedAt: now });
}

export async function deletePasswordCredential(
  executor: DatabaseExecutor,
  normalisedEmail: string,
): Promise<string | null> {
  const deleted = await executor
    .delete(passwordCredentialsTable)
    .where(eq(passwordCredentialsTable.email, normalisedEmail))
    .returning({ accountId: passwordCredentialsTable.accountId });
  return deleted[0]?.accountId ?? null;
}

export interface PasswordReplacement {
  readonly email: string;
  readonly passwordHash: string;
  readonly mustChoosePassword: boolean;
}

export async function replacePassword(
  executor: DatabaseExecutor,
  replacement: PasswordReplacement,
): Promise<string | null> {
  const written = await executor
    .update(passwordCredentialsTable)
    .set({
      passwordHash: replacement.passwordHash,
      mustChoosePassword: replacement.mustChoosePassword,
    })
    .where(eq(passwordCredentialsTable.email, replacement.email))
    .returning({ accountId: passwordCredentialsTable.accountId });
  return written[0]?.accountId ?? null;
}

export interface VerifiedPasswordReplacement extends PasswordReplacement {
  readonly verifiedPasswordHash: string;
}

export async function replaceVerifiedPassword(
  executor: DatabaseExecutor,
  replacement: VerifiedPasswordReplacement,
): Promise<string | null> {
  const written = await executor
    .update(passwordCredentialsTable)
    .set({
      passwordHash: replacement.passwordHash,
      mustChoosePassword: replacement.mustChoosePassword,
    })
    .where(
      and(
        eq(passwordCredentialsTable.email, replacement.email),
        eq(passwordCredentialsTable.passwordHash, replacement.verifiedPasswordHash),
      ),
    )
    .returning({ accountId: passwordCredentialsTable.accountId });
  return written[0]?.accountId ?? null;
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
