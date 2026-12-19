import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { getDatabase } from '../database/client';
import {
  openConnectionsForConcurrentRequests,
  readCookiePair,
  runAccountCopyMigration,
  runWithWritesToTableHeld,
  truncateAllTables,
} from '../../../test/database-utils';
import { upsertOrganiserEmails } from '../edition/edition-settings.repository';
import { accountsTable, passwordCredentialsTable } from './auth.schema';
import { findPasswordCredential } from './password-account.repository';
import { hashPassword } from './password-hash.utils';
import {
  AuthDeniedError,
  findSignedInAccount,
  listAccountSummaries,
  type SignInResult,
  signInWithoutGoogle,
} from './auth.service';
import {
  PasswordAccountNotFoundError,
  resetPassword,
  signInWithPassword,
  signUpWithPassword,
} from './password-account.service';

const NOW = new Date('2027-01-17T11:00:00Z');
const ONE_MINUTE_MILLISECONDS = 60_000;
const FIFTEEN_MINUTES_MILLISECONDS = 15 * ONE_MINUTE_MILLISECONDS;
const LOU = { email: 'Lou@Example.fr ', password: 'loop after loop', displayName: ' Lou Coureur ' };
const MAXIMUM_ATTEMPTS = 5;
const LOU_GOOGLE = {
  subject: '108000000000000000001',
  email: 'lou@example.fr',
  displayName: 'Lou',
};
const LEGACY_SALT = Buffer.from('00112233445566778899aabbccddeeff', 'hex');

async function findSessionOf(signIn: SignInResult) {
  return findSignedInAccount(readCookiePair(signIn.setCookieHeaders));
}

const originalBootstrapEmails = process.env.ORGANISER_BOOTSTRAP_EMAILS;

async function failSignIn(password: string, attemptedAt: Date): Promise<unknown> {
  return signInWithPassword({ email: LOU.email, password }, attemptedAt).catch(
    (error: unknown) => error,
  );
}

function isRefusedFor(outcome: unknown, reason: string): boolean {
  return outcome instanceof AuthDeniedError && outcome.reason === reason;
}

// @FollowsBlueprint test-repository-integration
describe('password-account.service', () => {
  beforeEach(async () => {
    await truncateAllTables();
    delete process.env.ORGANISER_BOOTSTRAP_EMAILS;
  });

  afterAll(() => {
    if (originalBootstrapEmails === undefined) delete process.env.ORGANISER_BOOTSTRAP_EMAILS;
    else process.env.ORGANISER_BOOTSTRAP_EMAILS = originalBootstrapEmails;
  });

  it('creates an account with the trimmed lowercased email and the trimmed name, and opens a session', async () => {
    const signUp = await signUpWithPassword(LOU, NOW);
    expect(signUp.setCookieHeaders).toEqual([expect.stringMatching(/^lastloop_session=/)]);
    expect(signUp.account).toMatchObject({
      email: 'lou@example.fr',
      displayName: 'Lou Coureur',
      isOrganiser: false,
    });
    expect(await findSessionOf(signUp)).toEqual(signUp.account);
    expect(await listAccountSummaries([signUp.account.id])).toMatchObject([
      { signInMethod: 'password' },
    ]);
    const credential = await findPasswordCredential('lou@example.fr');
    expect(credential?.passwordHash).toMatch(/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
    expect(credential?.passwordHash).not.toContain(LOU.password);
  });

  it('gives two accounts two different salts for the same password', async () => {
    await signUpWithPassword(LOU, NOW);
    await signUpWithPassword({ ...LOU, email: 'sam@example.fr' }, NOW);
    const [, firstSalt] =
      (await findPasswordCredential('lou@example.fr'))?.passwordHash.split('$') ?? [];
    const [, secondSalt] =
      (await findPasswordCredential('sam@example.fr'))?.passwordHash.split('$') ?? [];
    expect(firstSalt).not.toBe(secondSalt);
  });

  it('refuses a second password account for the same email, whatever its case', async () => {
    await signUpWithPassword(LOU, NOW);
    await expect(
      signUpWithPassword({ ...LOU, email: 'LOU@example.FR' }, NOW),
    ).rejects.toMatchObject({ reason: 'email-uses-password' });
  });

  it('refuses a password account for an email a Google account holds', async () => {
    await signInWithoutGoogle(LOU_GOOGLE, NOW);
    await expect(signUpWithPassword(LOU, NOW)).rejects.toMatchObject({
      reason: 'email-uses-google',
    });
  });

  it('creates one password account out of two sign-ups for one email sent at once', async () => {
    await openConnectionsForConcurrentRequests();
    const outcomes = await runWithWritesToTableHeld(
      'auth_user',
      2,
      async () =>
        await Promise.allSettled([
          signUpWithPassword(LOU, NOW),
          signUpWithPassword({ ...LOU, email: 'LOU@example.fr' }, NOW),
        ]),
    );
    expect(outcomes.map((outcome) => outcome.status).toSorted()).toEqual(['fulfilled', 'rejected']);
    expect(outcomes.find((outcome) => outcome.status === 'rejected')).toMatchObject({
      reason: { reason: 'email-uses-password' },
    });
  });

  it('lets at most 5 of 6 attempts on one email sent at once reach the password check', async () => {
    await signUpWithPassword(LOU, NOW);
    const attemptCount = MAXIMUM_ATTEMPTS + 1;
    await openConnectionsForConcurrentRequests();
    const outcomes = await runWithWritesToTableHeld(
      'password_sign_in_failures',
      attemptCount,
      async () =>
        await Promise.all(
          Array.from({ length: attemptCount }, async () => failSignIn('wrong password', NOW)),
        ),
    );
    expect(outcomes.filter((outcome) => isRefusedFor(outcome, 'invalid-credentials'))).toHaveLength(
      MAXIMUM_ATTEMPTS,
    );
    expect(outcomes.filter((outcome) => isRefusedFor(outcome, 'too-many-attempts'))).toHaveLength(
      attemptCount - MAXIMUM_ATTEMPTS,
    );
  });

  it('signs in with the email in any case and the right password, onto the same account', async () => {
    const signUp = await signUpWithPassword(LOU, NOW);
    const signIn = await signInWithPassword(
      { email: 'LOU@example.fr', password: LOU.password },
      NOW,
    );
    expect(signIn.account).toEqual(signUp.account);
    expect(signIn.sessionToken).not.toBe(signUp.sessionToken);
  });

  it('answers the same reason for an unknown email and for a wrong password', async () => {
    await signUpWithPassword(LOU, NOW);
    await expect(
      signInWithPassword({ email: 'ghost@example.fr', password: LOU.password }, NOW),
    ).rejects.toMatchObject({ reason: 'invalid-credentials' });
    await expect(
      signInWithPassword({ email: LOU.email, password: 'loop after loop!' }, NOW),
    ).rejects.toMatchObject({ reason: 'invalid-credentials' });
  });

  it('tells a Google account to sign in with Google', async () => {
    await signInWithoutGoogle(LOU_GOOGLE, NOW);
    await expect(
      signInWithPassword({ email: LOU.email, password: LOU.password }, NOW),
    ).rejects.toMatchObject({ reason: 'email-uses-google' });
  });

  it('refuses the sixth attempt within 15 minutes, the right password included, then lets the email in again', async () => {
    await signUpWithPassword(LOU, NOW);
    for (let attempt = 0; attempt < MAXIMUM_ATTEMPTS; attempt += 1) {
      expect(await failSignIn('wrong password', NOW)).toMatchObject({
        reason: 'invalid-credentials',
      });
    }
    const justInside = new Date(NOW.getTime() + FIFTEEN_MINUTES_MILLISECONDS - 1);
    expect(await failSignIn(LOU.password, justInside)).toMatchObject({
      reason: 'too-many-attempts',
    });
    const windowOver = new Date(NOW.getTime() + FIFTEEN_MINUTES_MILLISECONDS);
    const signIn = await signInWithPassword(
      { email: LOU.email, password: LOU.password },
      windowOver,
    );
    expect(signIn.account.email).toBe('lou@example.fr');
  });

  it('counts unknown emails the same way, so the limit reveals nothing', async () => {
    for (let attempt = 0; attempt < MAXIMUM_ATTEMPTS; attempt += 1) {
      await signInWithPassword({ email: 'ghost@example.fr', password: 'whatever1' }, NOW).catch(
        () => undefined,
      );
    }
    await expect(
      signInWithPassword({ email: 'ghost@example.fr', password: 'whatever1' }, NOW),
    ).rejects.toMatchObject({ reason: 'too-many-attempts' });
  });

  it('forgets the failed attempts after a successful sign-in', async () => {
    await signUpWithPassword(LOU, NOW);
    for (let attempt = 0; attempt < MAXIMUM_ATTEMPTS - 1; attempt += 1) {
      await failSignIn('wrong password', NOW);
    }
    await signInWithPassword({ email: LOU.email, password: LOU.password }, NOW);
    for (let attempt = 0; attempt < MAXIMUM_ATTEMPTS - 1; attempt += 1) {
      await failSignIn('wrong password', NOW);
    }
    const signIn = await signInWithPassword({ email: LOU.email, password: LOU.password }, NOW);
    expect(signIn.account.email).toBe('lou@example.fr');
  });

  it('never makes an organiser of a password account whose email is listed', async () => {
    process.env.ORGANISER_BOOTSTRAP_EMAILS = 'lou@example.fr';
    await upsertOrganiserEmails({
      editionSlug: 'lepin-2027',
      organiserEmails: ['lou@example.fr'],
      updatedAt: NOW,
      updatedByAccountId: null,
    });
    const signUp = await signUpWithPassword(LOU, NOW);
    expect(signUp.account.isOrganiser).toBe(false);
    expect((await findSessionOf(signUp))?.isOrganiser).toBe(false);
  });

  it('makes the owner of a reset account choose a new password, then signs in with it', async () => {
    const signUp = await signUpWithPassword(LOU, NOW);
    await resetPassword({ email: 'LOU@example.fr', temporaryPassword: 'temporary-123' });
    expect(await findSessionOf(signUp)).toBeNull();
    await expect(
      signInWithPassword({ email: LOU.email, password: LOU.password }, NOW),
    ).rejects.toMatchObject({ reason: 'invalid-credentials' });
    await expect(
      signInWithPassword({ email: LOU.email, password: 'temporary-123' }, NOW),
    ).rejects.toMatchObject({ reason: 'password-change-required' });
    const signIn = await signInWithPassword(
      { email: LOU.email, password: 'temporary-123', newPassword: 'my own choice' },
      NOW,
    );
    expect(signIn.account.id).toBe(signUp.account.id);
    expect((await findPasswordCredential('lou@example.fr'))?.mustChoosePassword).toBe(false);
    await expect(
      signInWithPassword({ email: LOU.email, password: 'temporary-123' }, NOW),
    ).rejects.toMatchObject({ reason: 'invalid-credentials' });
    const again = await signInWithPassword({ email: LOU.email, password: 'my own choice' }, NOW);
    expect(again.account.id).toBe(signUp.account.id);
  });

  it('ignores a new password when no reset asked for one', async () => {
    await signUpWithPassword(LOU, NOW);
    await signInWithPassword(
      { email: LOU.email, password: LOU.password, newPassword: 'not asked for' },
      NOW,
    );
    const signIn = await signInWithPassword({ email: LOU.email, password: LOU.password }, NOW);
    expect(signIn.account.email).toBe('lou@example.fr');
  });

  it('clears the failed attempts of a reset account', async () => {
    await signUpWithPassword(LOU, NOW);
    for (let attempt = 0; attempt <= MAXIMUM_ATTEMPTS; attempt += 1) {
      await failSignIn('wrong password', NOW);
    }
    await resetPassword({ email: LOU.email, temporaryPassword: 'temporary-123' });
    await expect(
      signInWithPassword({ email: LOU.email, password: 'temporary-123' }, NOW),
    ).rejects.toMatchObject({ reason: 'password-change-required' });
  });

  it('refuses to reset a Google account or an unknown email', async () => {
    const camille = await signInWithoutGoogle(
      { ...LOU_GOOGLE, email: 'camille@example.fr', displayName: 'Camille' },
      NOW,
    );
    await expect(
      resetPassword({ email: 'camille@example.fr', temporaryPassword: 'temporary-123' }),
    ).rejects.toBeInstanceOf(PasswordAccountNotFoundError);
    await expect(
      resetPassword({ email: 'ghost@example.fr', temporaryPassword: 'temporary-123' }),
    ).rejects.toBeInstanceOf(PasswordAccountNotFoundError);
    expect(await findSessionOf(camille)).not.toBeNull();
  });

  it('signs in with a password hashed before the switch, onto the same account id', async () => {
    await getDatabase().insert(accountsTable).values({
      id: 'legacy-lou',
      email: 'lou@example.fr',
      displayName: 'Lou',
      signInMethod: 'password',
      createdAt: NOW,
      updatedAt: NOW,
    });
    await getDatabase()
      .insert(passwordCredentialsTable)
      .values({
        email: 'lou@example.fr',
        accountId: 'legacy-lou',
        passwordHash: await hashPassword(LOU.password, LEGACY_SALT),
        mustChoosePassword: false,
        createdAt: NOW,
      });
    await runAccountCopyMigration();
    const signIn = await signInWithPassword({ email: LOU.email, password: LOU.password }, NOW);
    expect(signIn.account).toMatchObject({ id: 'legacy-lou', email: 'lou@example.fr' });
    expect(await findSessionOf(signIn)).toMatchObject({ id: 'legacy-lou' });
  });

  it('keeps a reset made before the switch, so its owner still chooses a new password', async () => {
    await getDatabase().insert(accountsTable).values({
      id: 'legacy-lou',
      email: 'lou@example.fr',
      displayName: 'Lou',
      createdAt: NOW,
      updatedAt: NOW,
    });
    await getDatabase()
      .insert(passwordCredentialsTable)
      .values({
        email: 'lou@example.fr',
        accountId: 'legacy-lou',
        passwordHash: await hashPassword('temporary-123', LEGACY_SALT),
        mustChoosePassword: true,
        createdAt: NOW,
      });
    await runAccountCopyMigration();
    await expect(
      signInWithPassword({ email: LOU.email, password: 'temporary-123' }, NOW),
    ).rejects.toMatchObject({ reason: 'password-change-required' });
  });
});
