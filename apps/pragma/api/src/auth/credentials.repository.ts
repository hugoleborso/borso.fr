import {
  authAccountTable,
  authOAuthAccessTokenTable,
  authOAuthConsentTable,
  authOAuthRefreshTokenTable,
  authPasskeyTable,
  authSessionTable,
} from '@borso/shared/account-handling/account-handling-schema';
import { buildLoginIdentifier } from '@borso/shared/account-handling/login-identifier';
import { and, eq } from 'drizzle-orm';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import { memberTable } from '../members/members.schema';
import { authUserTable } from './credentials.schema';

const PASSWORD_PROVIDER_ID = 'credential';

export interface CredentialRow {
  readonly memberId: string;
  readonly username: string;
}

export interface PasskeyRow {
  readonly id: string;
  readonly label: string;
  readonly createdAt: Date | null;
}

// @FollowsBlueprint repository-projection
const CREDENTIAL_PROJECTION = {
  memberId: authUserTable.id,
  username: authUserTable.username,
} as const;

const PASSKEY_PROJECTION = {
  id: authPasskeyTable.id,
  label: authPasskeyTable.name,
  createdAt: authPasskeyTable.createdAt,
} as const;

function toCredentialRow(row: { memberId: string; username: string | null }): CredentialRow {
  return { memberId: row.memberId, username: row.username ?? '' };
}

function toPasskeyRow(row: {
  id: string;
  label: string | null;
  createdAt: Date | null;
}): PasskeyRow {
  return { id: row.id, label: row.label ?? '', createdAt: row.createdAt };
}

// @FollowsBlueprint repository-query
export async function findCredentialByUsername(username: string): Promise<CredentialRow | null> {
  const rows = await getDatabase()
    .select(CREDENTIAL_PROJECTION)
    .from(authUserTable)
    .where(eq(authUserTable.username, username))
    .limit(1);
  const row = rows[0];
  return row === undefined ? null : toCredentialRow(row);
}

export async function findCredentialByMemberId(memberId: string): Promise<CredentialRow | null> {
  const rows = await getDatabase()
    .select(CREDENTIAL_PROJECTION)
    .from(authUserTable)
    .where(eq(authUserTable.id, memberId))
    .limit(1);
  const row = rows[0];
  return row === undefined ? null : toCredentialRow(row);
}

export interface NewCredential {
  readonly memberId: string;
  readonly username: string;
  readonly passwordHash: string;
  readonly createdAt: Date;
}

// @FollowsBlueprint repository-owned-transaction
export async function insertCredential(credential: NewCredential): Promise<void> {
  await getDatabase().transaction(async (transaction) => {
    const [member] = await transaction
      .select({ firstName: memberTable.firstName })
      .from(memberTable)
      .where(eq(memberTable.id, credential.memberId))
      .limit(1);
    await transaction.insert(authUserTable).values({
      id: credential.memberId,
      name: member?.firstName ?? credential.username,
      login: buildLoginIdentifier(credential.username, credential.memberId),
      username: credential.username,
      displayUsername: credential.username,
      createdAt: credential.createdAt,
      updatedAt: credential.createdAt,
    });
    await transaction.insert(authAccountTable).values({
      id: crypto.randomUUID(),
      accountId: credential.memberId,
      providerId: PASSWORD_PROVIDER_ID,
      userId: credential.memberId,
      password: credential.passwordHash,
      createdAt: credential.createdAt,
      updatedAt: credential.createdAt,
    });
  });
}

// @FollowsBlueprint repository-owned-transaction
export async function runInOneCredentialTransaction<Result>(
  work: (executor: DatabaseExecutor) => Promise<Result>,
): Promise<Result> {
  return await getDatabase().transaction(work);
}

export async function updateCredentialPassword(
  executor: DatabaseExecutor,
  memberId: string,
  passwordHash: string,
  now: Date,
): Promise<void> {
  await executor
    .update(authAccountTable)
    .set({ password: passwordHash, updatedAt: now })
    .where(
      and(
        eq(authAccountTable.userId, memberId),
        eq(authAccountTable.providerId, PASSWORD_PROVIDER_ID),
      ),
    );
}

export async function deleteSessionsOfMember(
  executor: DatabaseExecutor,
  memberId: string,
): Promise<void> {
  await executor.delete(authSessionTable).where(eq(authSessionTable.userId, memberId));
}

export async function deleteEverySession(executor: DatabaseExecutor): Promise<void> {
  await executor.delete(authSessionTable);
}

export async function findPasswordAccountOfUsername(
  username: string,
): Promise<{ readonly id: string } | null> {
  const rows = await getDatabase()
    .select({ id: authAccountTable.id })
    .from(authAccountTable)
    .innerJoin(authUserTable, eq(authUserTable.id, authAccountTable.userId))
    .where(
      and(
        eq(authUserTable.username, username),
        eq(authAccountTable.providerId, PASSWORD_PROVIDER_ID),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}

export async function findPasskeyByCredentialId(
  credentialId: string,
): Promise<{ readonly aaguid: string | null } | null> {
  const rows = await getDatabase()
    .select({ aaguid: authPasskeyTable.aaguid })
    .from(authPasskeyTable)
    .where(eq(authPasskeyTable.credentialID, credentialId))
    .limit(1);
  return rows[0] ?? null;
}

export async function deleteAssistantGrantsOfMember(
  executor: DatabaseExecutor,
  memberId: string,
): Promise<void> {
  await executor
    .delete(authOAuthAccessTokenTable)
    .where(eq(authOAuthAccessTokenTable.userId, memberId));
  await executor
    .delete(authOAuthRefreshTokenTable)
    .where(eq(authOAuthRefreshTokenTable.userId, memberId));
  await executor.delete(authOAuthConsentTable).where(eq(authOAuthConsentTable.userId, memberId));
}

export async function deleteCredentialsForMember(
  executor: DatabaseExecutor,
  memberId: string,
): Promise<void> {
  await deleteAssistantGrantsOfMember(executor, memberId);
  await executor.delete(authPasskeyTable).where(eq(authPasskeyTable.userId, memberId));
  await executor.delete(authSessionTable).where(eq(authSessionTable.userId, memberId));
  await executor.delete(authAccountTable).where(eq(authAccountTable.userId, memberId));
  await executor.delete(authUserTable).where(eq(authUserTable.id, memberId));
}

export async function listPasskeysForMember(memberId: string): Promise<PasskeyRow[]> {
  const rows = await getDatabase()
    .select(PASSKEY_PROJECTION)
    .from(authPasskeyTable)
    .where(eq(authPasskeyTable.userId, memberId));
  return rows.map(toPasskeyRow);
}

export async function updatePasskeyLabel(
  memberId: string,
  passkeyId: string,
  label: string,
): Promise<PasskeyRow | null> {
  const [updated] = await getDatabase()
    .update(authPasskeyTable)
    .set({ name: label })
    .where(and(eq(authPasskeyTable.userId, memberId), eq(authPasskeyTable.id, passkeyId)))
    .returning(PASSKEY_PROJECTION);
  return updated === undefined ? null : toPasskeyRow(updated);
}

export async function deletePasskey(memberId: string, passkeyId: string): Promise<number> {
  const deleted = await getDatabase()
    .delete(authPasskeyTable)
    .where(and(eq(authPasskeyTable.userId, memberId), eq(authPasskeyTable.id, passkeyId)))
    .returning({ id: authPasskeyTable.id });
  return deleted.length;
}
