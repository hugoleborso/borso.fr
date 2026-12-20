import { beforeEach, describe, expect, it } from 'vitest';
import { authSessionTable } from '@borso/shared/account-handling/account-handling-schema';
import { truncateAllTables } from '../../../test/database-utils';
import { getDatabase } from '../database/client';
import {
  deleteAccountSessions,
  deleteSessionOfToken,
  deleteSignInUser,
  didInsertSignInUser,
  didRefreshSignInUser,
  didUpdateAccountProfile,
  findAccountWithProfile,
  findEmailHolder,
  findGoogleSubjectOwner,
  findSessionExpiry,
  insertAccountIdentity,
  insertGoogleSignIn,
  isEmailHeldByGoogleAccount,
  listAccountSignInRows,
  purgeExpiredSessions,
  upsertAccountIdentity,
} from './auth.repository';
import {
  countSignInAttempt,
  deletePasswordCredential,
  findPasswordCredential,
  forgetSignInAttempts,
  insertPasswordSignIn,
  purgeEndedSignInWindows,
  replacePassword,
  replaceVerifiedPassword,
} from './password-account.repository';

const NOW = new Date('2027-01-17T11:00:00Z');
const ONE_MINUTE_MILLISECONDS = 60_000;
const CAMILLE = { id: 'google-sub-camille', email: 'Camille@Example.fr', displayName: 'Camille' };
const CAMILLE_USER = {
  id: CAMILLE.id,
  normalisedEmail: 'camille@example.fr',
  displayName: 'Camille',
};
const LOU = { id: 'uuid-1', email: 'lou@example.fr', displayName: 'Lou' };

async function createGoogleAccount(): Promise<void> {
  const executor = getDatabase();
  await didInsertSignInUser(executor, CAMILLE_USER, NOW);
  await insertGoogleSignIn(executor, { accountId: CAMILLE.id, googleSubject: CAMILLE.id }, NOW);
  await insertAccountIdentity(executor, CAMILLE, NOW);
}

async function createPasswordAccount(passwordHash = 'h1'): Promise<void> {
  const executor = getDatabase();
  await didInsertSignInUser(
    executor,
    { id: LOU.id, normalisedEmail: LOU.email, displayName: LOU.displayName },
    NOW,
  );
  await insertPasswordSignIn(executor, { accountId: LOU.id, passwordHash }, NOW);
  await insertAccountIdentity(executor, LOU, NOW);
}

async function insertSession(token: string, userId: string, expiresAt: Date): Promise<void> {
  await getDatabase()
    .insert(authSessionTable)
    .values({ id: token, token, userId, expiresAt, createdAt: NOW, updatedAt: NOW });
}

// @FollowsBlueprint test-repository-integration
describe('auth.repository', () => {
  beforeEach(async () => {
    await truncateAllTables();
    await createGoogleAccount();
  });

  it('finds the account a Google subject signs in to, and nothing for an unknown subject', async () => {
    expect(await findGoogleSubjectOwner(CAMILLE.id)).toMatchObject({ accountId: CAMILLE.id });
    expect(await findGoogleSubjectOwner('google-sub-ghost')).toBeNull();
  });

  it('finds the account holding an email, and frees it once that account is deleted', async () => {
    expect(await findEmailHolder('camille@example.fr')).toBe(CAMILLE.id);
    expect(await findEmailHolder('ghost@example.fr')).toBeNull();
    await deleteSignInUser(getDatabase(), CAMILLE.id);
    expect(await findEmailHolder('camille@example.fr')).toBeNull();
  });

  it('refuses a second sign-in user for one email or one id, and refreshes an existing one', async () => {
    expect(
      await didInsertSignInUser(getDatabase(), { ...CAMILLE_USER, id: 'someone-else' }, NOW),
    ).toBe(false);
    expect(await didInsertSignInUser(getDatabase(), CAMILLE_USER, NOW)).toBe(false);
    expect(
      await didRefreshSignInUser(
        getDatabase(),
        { ...CAMILLE_USER, normalisedEmail: 'camille@new.fr' },
        NOW,
      ),
    ).toBe(true);
    expect(await findEmailHolder('camille@new.fr')).toBe(CAMILLE.id);
    expect(await didRefreshSignInUser(getDatabase(), { ...CAMILLE_USER, id: 'ghost' }, NOW)).toBe(
      false,
    );
  });

  it('keeps the profile a runner filled in when Google refreshes the name at the next sign-in', async () => {
    const profile = {
      birthDate: '1990-04-12',
      emergencyContactName: 'Dominique',
      emergencyContactPhone: '+33 6 00 00 00 00',
      phone: null,
      licenceOrPpsNumber: null,
    };
    expect(await didUpdateAccountProfile(CAMILLE.id, profile, NOW)).toBe(true);
    await upsertAccountIdentity(getDatabase(), { ...CAMILLE, displayName: 'Camille R.' }, NOW);
    expect(await findAccountWithProfile(CAMILLE.id)).toEqual({
      ...CAMILLE,
      displayName: 'Camille R.',
      ...profile,
    });
  });

  it('updates no profile and finds no account behind an unknown subject', async () => {
    const profile = {
      birthDate: null,
      emergencyContactName: null,
      emergencyContactPhone: null,
      phone: null,
      licenceOrPpsNumber: null,
    };
    expect(await didUpdateAccountProfile('google-sub-ghost', profile, NOW)).toBe(false);
    expect(await findAccountWithProfile('google-sub-ghost')).toBeNull();
  });

  it('lists the accounts asked for with how each signs in, and nothing for an empty list', async () => {
    await createPasswordAccount();
    expect(await listAccountSignInRows([CAMILLE.id, LOU.id, 'google-sub-ghost'])).toEqual(
      expect.arrayContaining([
        { ...CAMILLE, hasGoogleSignIn: true, hasPasswordSignIn: false },
        { ...LOU, hasGoogleSignIn: false, hasPasswordSignIn: true },
      ]),
    );
    expect(await listAccountSignInRows([])).toEqual([]);
  });

  it('finds a Google account by its email, and never a password account', async () => {
    await createPasswordAccount();
    expect(await isEmailHeldByGoogleAccount('camille@example.fr')).toBe(true);
    expect(await isEmailHeldByGoogleAccount('lou@example.fr')).toBe(false);
    expect(await isEmailHeldByGoogleAccount('ghost@example.fr')).toBe(false);
  });

  it('reads the expiry of a session, deletes it by its token, and purges only expired ones', async () => {
    const later = new Date(NOW.getTime() + ONE_MINUTE_MILLISECONDS);
    const earlier = new Date(NOW.getTime() - ONE_MINUTE_MILLISECONDS);
    await insertSession('live', CAMILLE.id, later);
    await insertSession('dead', CAMILLE.id, earlier);
    await insertSession('other', CAMILLE.id, later);
    expect(await findSessionExpiry('live')).toEqual(later);
    expect(await findSessionExpiry('ghost')).toBeNull();
    await purgeExpiredSessions(NOW);
    expect(await findSessionExpiry('dead')).toBeNull();
    await deleteSessionOfToken('other');
    expect(await findSessionExpiry('other')).toBeNull();
    expect(await findSessionExpiry('live')).toEqual(later);
  });

  it('deletes every session of one account and only of it', async () => {
    const later = new Date(NOW.getTime() + ONE_MINUTE_MILLISECONDS);
    await insertSession('session-1', CAMILLE.id, later);
    await insertSession('session-2', CAMILLE.id, later);
    await insertSession('session-other', 'someone-else', later);
    await deleteAccountSessions(CAMILLE.id);
    expect(await findSessionExpiry('session-1')).toBeNull();
    expect(await findSessionExpiry('session-2')).toBeNull();
    expect(await findSessionExpiry('session-other')).toEqual(later);
  });

  it('finds the password of an email, and none for a Google account or an unknown email', async () => {
    await createPasswordAccount();
    expect(await findPasswordCredential('lou@example.fr')).toMatchObject({
      accountId: LOU.id,
      passwordHash: 'h1',
      mustChoosePassword: false,
    });
    expect(await findPasswordCredential('camille@example.fr')).toBeNull();
    expect(await findPasswordCredential('ghost@example.fr')).toBeNull();
  });

  it('replaces a password and its flag, answers its account, and touches no unknown email', async () => {
    await createPasswordAccount();
    expect(
      await replacePassword(getDatabase(), {
        email: 'lou@example.fr',
        passwordHash: 'h2',
        mustChoosePassword: true,
      }),
    ).toBe(LOU.id);
    expect(await findPasswordCredential('lou@example.fr')).toMatchObject({
      passwordHash: 'h2',
      mustChoosePassword: true,
    });
    expect(
      await replacePassword(getDatabase(), {
        email: 'camille@example.fr',
        passwordHash: 'h',
        mustChoosePassword: true,
      }),
    ).toBeNull();
  });

  it('replaces a password only while it still has the hash the sign-in verified', async () => {
    await createPasswordAccount();
    const settled = { email: 'lou@example.fr', passwordHash: 'h2', mustChoosePassword: false };
    expect(
      await replaceVerifiedPassword(getDatabase(), { ...settled, verifiedPasswordHash: 'h0' }),
    ).toBeNull();
    expect(await findPasswordCredential('lou@example.fr')).toMatchObject({ passwordHash: 'h1' });
    expect(
      await replaceVerifiedPassword(getDatabase(), { ...settled, verifiedPasswordHash: 'h1' }),
    ).toBe(LOU.id);
    expect(await findPasswordCredential('lou@example.fr')).toMatchObject({ passwordHash: 'h2' });
  });

  it('deletes a password credential once and answers the account it held', async () => {
    await createPasswordAccount();
    expect(await deletePasswordCredential(getDatabase(), LOU.id)).toBe(LOU.id);
    expect(await deletePasswordCredential(getDatabase(), LOU.id)).toBeNull();
    expect(await findPasswordCredential('lou@example.fr')).toBeNull();
  });

  it('counts the attempts of a window, then starts again once the window has ended', async () => {
    const floor = new Date(NOW.getTime() - 15 * ONE_MINUTE_MILLISECONDS);
    expect(await countSignInAttempt('lou@example.fr', NOW, floor)).toBe(1);
    expect(await countSignInAttempt('lou@example.fr', NOW, floor)).toBe(2);
    expect(await countSignInAttempt('other@example.fr', NOW, floor)).toBe(1);
    const afterTheWindow = new Date(NOW.getTime() + 15 * ONE_MINUTE_MILLISECONDS);
    expect(await countSignInAttempt('lou@example.fr', afterTheWindow, NOW)).toBe(1);
    expect(await countSignInAttempt('lou@example.fr', afterTheWindow, NOW)).toBe(2);
  });

  it("forgets one email's attempts, and purges only the windows that have ended", async () => {
    const floor = new Date(NOW.getTime() - ONE_MINUTE_MILLISECONDS);
    await countSignInAttempt('lou@example.fr', NOW, floor);
    await countSignInAttempt(
      'old@example.fr',
      new Date(NOW.getTime() - 2 * ONE_MINUTE_MILLISECONDS),
      floor,
    );
    await forgetSignInAttempts('lou@example.fr');
    expect(await countSignInAttempt('lou@example.fr', NOW, floor)).toBe(1);
    await purgeEndedSignInWindows(floor);
    expect(await countSignInAttempt('old@example.fr', NOW, new Date(0))).toBe(1);
    expect(await countSignInAttempt('lou@example.fr', NOW, new Date(0))).toBe(2);
  });
});
