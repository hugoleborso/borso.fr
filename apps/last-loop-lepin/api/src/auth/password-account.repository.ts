import { randomUUID } from 'node:crypto';
import { and, eq, gt, inArray, like, lte, type SQL, sql } from 'drizzle-orm';
import {
  authAccountTable,
  authVerificationTable,
} from '@borso/shared/account-handling/account-handling-schema';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import {
  type AttemptWindowTable,
  authUserTable,
  PASSWORD_PROVIDER_ID,
  passwordResetRequestsTable,
  passwordSignInFailuresTable,
} from './auth.schema';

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

interface WrittenPassword {
  readonly passwordHash: string;
  readonly mustChoosePassword: boolean;
}

export interface PasswordReplacement extends WrittenPassword {
  readonly email: string;
}

interface PasswordOwner {
  readonly accountId: string;
  readonly email: string;
}

async function writePasswordReplacement(
  executor: DatabaseExecutor,
  replacement: WrittenPassword,
  credentialCondition: SQL | undefined,
): Promise<PasswordOwner | null> {
  const written = await executor
    .update(authAccountTable)
    .set({ password: replacement.passwordHash })
    .where(and(isPasswordSignIn, credentialCondition))
    .returning({ accountId: authAccountTable.userId });
  const accountId = written[0]?.accountId;
  if (accountId === undefined) return null;
  const owners = await executor
    .update(authUserTable)
    .set({ mustChoosePassword: replacement.mustChoosePassword })
    .where(eq(authUserTable.id, accountId))
    .returning({ accountId: authUserTable.id, email: authUserTable.email });
  return owners[0] ?? null;
}

function buildHeldByEmailCondition(executor: DatabaseExecutor, email: string): SQL {
  const holder = executor
    .select({ id: authUserTable.id })
    .from(authUserTable)
    .where(eq(authUserTable.email, email));
  return inArray(authAccountTable.userId, holder);
}

export async function replacePassword(
  executor: DatabaseExecutor,
  replacement: PasswordReplacement,
): Promise<string | null> {
  const owner = await writePasswordReplacement(
    executor,
    replacement,
    buildHeldByEmailCondition(executor, replacement.email),
  );
  return owner?.accountId ?? null;
}

export interface VerifiedPasswordReplacement extends PasswordReplacement {
  readonly verifiedPasswordHash: string;
}

export async function replaceVerifiedPassword(
  executor: DatabaseExecutor,
  replacement: VerifiedPasswordReplacement,
): Promise<string | null> {
  const owner = await writePasswordReplacement(
    executor,
    replacement,
    and(
      buildHeldByEmailCondition(executor, replacement.email),
      eq(authAccountTable.password, replacement.verifiedPasswordHash),
    ),
  );
  return owner?.accountId ?? null;
}

const PASSWORD_RESET_IDENTIFIER_PREFIX = 'reset-password:';

// @FollowsBlueprint repository-conditional-claim
export async function spendPasswordResetLinks(
  executor: DatabaseExecutor,
  token: string,
  now: Date,
): Promise<string | null> {
  const identifier = `${PASSWORD_RESET_IDENTIFIER_PREFIX}${token}`;
  const holder = executor
    .select({ accountId: authVerificationTable.value })
    .from(authVerificationTable)
    .where(
      and(
        eq(authVerificationTable.identifier, identifier),
        gt(authVerificationTable.expiresAt, now),
      ),
    );
  const spent = await executor
    .delete(authVerificationTable)
    .where(
      and(
        like(authVerificationTable.identifier, `${PASSWORD_RESET_IDENTIFIER_PREFIX}%`),
        inArray(authVerificationTable.value, holder),
      ),
    )
    .returning({
      identifier: authVerificationTable.identifier,
      accountId: authVerificationTable.value,
    });
  return spent.find((link) => link.identifier === identifier)?.accountId ?? null;
}

export async function replacePasswordOfAccount(
  executor: DatabaseExecutor,
  replacement: { readonly accountId: string; readonly passwordHash: string },
): Promise<string | null> {
  const owner = await writePasswordReplacement(
    executor,
    { passwordHash: replacement.passwordHash, mustChoosePassword: false },
    eq(authAccountTable.userId, replacement.accountId),
  );
  return owner?.email ?? null;
}

// @FollowsBlueprint repository-atomic-counter
async function countAttempt(
  table: AttemptWindowTable,
  normalisedEmail: string,
  now: Date,
  windowFloor: Date,
): Promise<number> {
  const isWindowOver = sql`${table.windowStartedAt} <= ${windowFloor.toISOString()}::timestamptz`;
  const rows = await getDatabase()
    .insert(table)
    .values({ email: normalisedEmail, attemptCount: 1, windowStartedAt: now })
    .onConflictDoUpdate({
      target: table.email,
      set: {
        attemptCount: sql`CASE WHEN ${isWindowOver} THEN 1 ELSE ${table.attemptCount} + 1 END`,
        windowStartedAt: sql`CASE WHEN ${isWindowOver} THEN ${now.toISOString()}::timestamptz ELSE ${table.windowStartedAt} END`,
      },
    })
    .returning({ attemptCount: table.attemptCount });
  return rows[0]?.attemptCount ?? 1;
}

// @FollowsBlueprint repository-atomic-counter
export async function countSignInAttempt(
  normalisedEmail: string,
  now: Date,
  windowFloor: Date,
): Promise<number> {
  return await countAttempt(passwordSignInFailuresTable, normalisedEmail, now, windowFloor);
}

export async function countPasswordResetRequest(
  normalisedEmail: string,
  now: Date,
  windowFloor: Date,
): Promise<number> {
  return await countAttempt(passwordResetRequestsTable, normalisedEmail, now, windowFloor);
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
