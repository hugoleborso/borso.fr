import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { authAccountTable } from '@borso/shared/account-handling/account-handling-schema';
import { runAccountCopyMigration, truncateAllTables } from '../../../test/database-utils';
import { accountsTable, authUserTable, passwordCredentialsTable } from '../auth/auth.schema';
import { signInWithPassword } from '../auth/password-account.service';
import { getDatabase } from './client';

const NOW = new Date('2026-12-01T10:00:00Z');

async function seedLegacyAccounts(): Promise<void> {
  await getDatabase()
    .insert(accountsTable)
    .values([
      {
        id: 'google-sub-anna',
        email: 'Anna@Example.fr',
        displayName: 'Anna',
        signInMethod: 'google',
        googleSubject: 'google-sub-anna',
        createdAt: NOW,
        updatedAt: NOW,
      },
      {
        id: 'uuid-bastien',
        email: 'bastien@example.fr',
        displayName: 'Bastien',
        signInMethod: 'google',
        googleSubject: 'google-sub-bastien',
        createdAt: NOW,
        updatedAt: NOW,
      },
      {
        id: 'uuid-chloe',
        email: 'chloe@example.fr',
        displayName: 'Chloé',
        signInMethod: 'password',
        createdAt: NOW,
        updatedAt: NOW,
      },
      {
        id: 'uuid-anna-password',
        email: 'anna@example.fr',
        displayName: 'Anna bis',
        signInMethod: 'password',
        createdAt: NOW,
        updatedAt: NOW,
      },
    ]);
  await getDatabase()
    .insert(passwordCredentialsTable)
    .values([
      {
        email: 'chloe@example.fr',
        accountId: 'uuid-chloe',
        passwordHash: 'scrypt$00$11',
        mustChoosePassword: true,
        createdAt: NOW,
      },
      {
        email: 'anna@example.fr',
        accountId: 'uuid-anna-password',
        passwordHash: 'scrypt$22$33',
        mustChoosePassword: false,
        createdAt: NOW,
      },
    ]);
}

async function readCopiedRows() {
  const users = await getDatabase()
    .select({
      id: authUserTable.id,
      email: authUserTable.email,
      name: authUserTable.name,
      mustChoosePassword: authUserTable.mustChoosePassword,
    })
    .from(authUserTable)
    .orderBy(authUserTable.id);
  const signIns = await getDatabase()
    .select({
      id: authAccountTable.id,
      accountId: authAccountTable.accountId,
      providerId: authAccountTable.providerId,
      userId: authAccountTable.userId,
      password: authAccountTable.password,
    })
    .from(authAccountTable)
    .orderBy(authAccountTable.id);
  return { users, signIns };
}

// @FollowsBlueprint test-repository-integration
describe('0016_copy_accounts_into_better_auth', () => {
  beforeEach(async () => {
    await truncateAllTables();
    await seedLegacyAccounts();
  });

  it('copies each account with its id, its Google subject and its password hash', async () => {
    await runAccountCopyMigration();
    expect(await readCopiedRows()).toEqual({
      users: [
        {
          id: 'google-sub-anna',
          email: 'anna@example.fr',
          name: 'Anna',
          mustChoosePassword: false,
        },
        {
          id: 'uuid-bastien',
          email: 'bastien@example.fr',
          name: 'Bastien',
          mustChoosePassword: false,
        },
        { id: 'uuid-chloe', email: 'chloe@example.fr', name: 'Chloé', mustChoosePassword: true },
      ],
      signIns: [
        {
          id: 'copied:google:google-sub-anna',
          accountId: 'google-sub-anna',
          providerId: 'google',
          userId: 'google-sub-anna',
          password: null,
        },
        {
          id: 'copied:google:google-sub-bastien',
          accountId: 'google-sub-bastien',
          providerId: 'google',
          userId: 'uuid-bastien',
          password: null,
        },
        {
          id: 'copied:password:uuid-chloe',
          accountId: 'uuid-chloe',
          providerId: 'credential',
          userId: 'uuid-chloe',
          password: 'scrypt$00$11',
        },
      ],
    });
  });

  it('inserts nothing new when it runs a second time', async () => {
    await runAccountCopyMigration();
    const once = await readCopiedRows();
    await runAccountCopyMigration();
    expect(await readCopiedRows()).toEqual(once);
  });

  it('keeps the Google account and shuts the password account out when both exist for one email', async () => {
    await runAccountCopyMigration();
    const anna = await getDatabase()
      .select({ id: authUserTable.id })
      .from(authUserTable)
      .where(eq(authUserTable.email, 'anna@example.fr'));
    expect(anna).toEqual([{ id: 'google-sub-anna' }]);
    await expect(
      signInWithPassword({ email: 'anna@example.fr', password: 'whatever1' }, NOW),
    ).rejects.toMatchObject({ reason: 'email-uses-google' });
  });
});
