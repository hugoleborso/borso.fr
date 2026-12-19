import { eq } from 'drizzle-orm';
import { authPasskeyTable } from '@borso/shared/account-handling/account-handling-schema';
import { type Database, getDatabase } from '../database/client';
import { accountTable, authUserTable } from './accounts.schema';

export type AccountRow = typeof accountTable.$inferSelect;

export interface NewMember {
  readonly account: AccountRow;
  readonly username: string;
}

export interface StoredPasskeyOrigin {
  readonly aaguid: string | null;
}

export function lendAccountHandlingDatabase(): Database {
  return getDatabase();
}

// @FollowsBlueprint repository-query
export async function findAccount(accountId: string): Promise<AccountRow | null> {
  const database = getDatabase();
  const rows = await database
    .select()
    .from(accountTable)
    .where(eq(accountTable.id, accountId))
    .limit(1);
  return rows[0] ?? null;
}

export async function findPasskeyOrigin(credentialId: string): Promise<StoredPasskeyOrigin | null> {
  const database = getDatabase();
  const rows = await database
    .select({ aaguid: authPasskeyTable.aaguid })
    .from(authPasskeyTable)
    .where(eq(authPasskeyTable.credentialID, credentialId))
    .limit(1);
  return rows[0] ?? null;
}

export async function insertMember(member: NewMember): Promise<void> {
  const { account } = member;
  await getDatabase().transaction(async (transaction) => {
    await transaction.insert(authUserTable).values({
      id: account.id,
      name: account.name,
      username: member.username,
      createdAt: account.createdAt,
      updatedAt: account.createdAt,
    });
    await transaction.insert(accountTable).values(account);
  });
}

export async function deleteMember(accountId: string): Promise<void> {
  await getDatabase().transaction(async (transaction) => {
    await transaction.delete(accountTable).where(eq(accountTable.id, accountId));
    await transaction.delete(authUserTable).where(eq(authUserTable.id, accountId));
  });
}
