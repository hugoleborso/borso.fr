import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  openConnectionsForConcurrentRequests,
  readCookiePair,
  runAccountCopyMigration,
  runWithWritesToTableHeld,
  truncateAllTables,
} from '../../../test/database-utils';
import {
  answerWithTestGoogleSigningKeys,
  makeGoogleIdToken,
  TEST_GOOGLE_CERTIFICATES,
  TEST_GOOGLE_CLIENT_ID,
} from '../../../test/fixtures';
import { getDatabase } from '../database/client';
import { upsertOrganiserEmails } from '../edition/edition-settings.repository';
import { accountsTable } from './auth.schema';
import { countSignInAttempt, findPasswordCredential } from './password-account.repository';
import {
  findSignedInAccount,
  listAccountSummaries,
  readSignInConfiguration,
  type SignInResult,
  signInWithGoogle,
  signInWithoutGoogle,
  signOut,
} from './auth.service';
import { type GoogleIdentityVerifier, verifyGoogleIdToken } from './google-identity.adapter';
import { signInWithPassword, signUpWithPassword } from './password-account.service';

const NOW = new Date();
const THIRTY_DAYS_MILLISECONDS = 30 * 24 * 60 * 60 * 1000;
const CLOCK_DRIFT_MILLISECONDS = 60_000;
const SECONDS_PER_HOUR = 3_600;
const MILLISECONDS_PER_SECOND = 1_000;

const CAMILLE_PASSWORD = {
  email: 'Camille@Example.fr',
  password: 'long enough',
  displayName: 'Camille',
};
const ONE_MINUTE_MILLISECONDS = 60_000;

const verifyWithTestCertificates: GoogleIdentityVerifier = (idToken, clientId) =>
  verifyGoogleIdToken(idToken, clientId, async () => TEST_GOOGLE_CERTIFICATES);

const ENVIRONMENT_NAMES = ['GOOGLE_CLIENT_ID', 'ORGANISER_BOOTSTRAP_EMAILS', 'ALLOW_TEST_SEED'];
const originalEnvironment = new Map(ENVIRONMENT_NAMES.map((name) => [name, process.env[name]]));

function restoreEnvironment(): void {
  for (const [name, value] of originalEnvironment) {
    if (value === undefined) {
      delete process.env[name];
    } else {
      process.env[name] = value;
    }
  }
}

async function findSessionOf(signIn: SignInResult) {
  return findSignedInAccount(readCookiePair(signIn.setCookieHeaders));
}

// @FollowsBlueprint test-repository-integration
describe('auth.service', () => {
  beforeEach(async () => {
    await truncateAllTables();
    process.env.GOOGLE_CLIENT_ID = TEST_GOOGLE_CLIENT_ID;
    delete process.env.ORGANISER_BOOTSTRAP_EMAILS;
    vi.spyOn(globalThis, 'fetch').mockImplementation(answerWithTestGoogleSigningKeys);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(() => {
    restoreEnvironment();
  });

  it('opens a 30-day session for a verified Google account and stores the account', async () => {
    const signIn = await signInWithGoogle(makeGoogleIdToken(), NOW, verifyWithTestCertificates);
    expect(
      Math.abs(signIn.expiresAt.getTime() - NOW.getTime() - THIRTY_DAYS_MILLISECONDS),
    ).toBeLessThan(CLOCK_DRIFT_MILLISECONDS);
    expect(signIn.account).toEqual({
      id: '108000000000000000001',
      email: 'camille@example.fr',
      displayName: 'Camille Exemple',
      isOrganiser: false,
    });
    expect(await findSessionOf(signIn)).toEqual(signIn.account);
    expect(await listAccountSummaries([signIn.account.id])).toEqual([
      {
        id: '108000000000000000001',
        email: 'camille@example.fr',
        displayName: 'Camille Exemple',
        signInMethod: 'google',
      },
    ]);
  });

  it('refuses a token issued for another client id', async () => {
    const token = makeGoogleIdToken({ aud: 'someone-else.apps.googleusercontent.com' });
    await expect(signInWithGoogle(token, NOW, verifyWithTestCertificates)).rejects.toMatchObject({
      reason: 'invalid-token',
    });
  });

  it('refuses a token from another issuer', async () => {
    const token = makeGoogleIdToken({ iss: 'https://evil.example.com' });
    await expect(signInWithGoogle(token, NOW, verifyWithTestCertificates)).rejects.toMatchObject({
      reason: 'invalid-token',
    });
  });

  it('refuses an expired token', async () => {
    const issuedAt = Math.floor(Date.now() / MILLISECONDS_PER_SECOND) - 2 * SECONDS_PER_HOUR;
    const token = makeGoogleIdToken({ iat: issuedAt, exp: issuedAt + SECONDS_PER_HOUR });
    await expect(signInWithGoogle(token, NOW, verifyWithTestCertificates)).rejects.toMatchObject({
      reason: 'invalid-token',
    });
  });

  it('refuses an account whose email Google has not verified', async () => {
    const token = makeGoogleIdToken({ email_verified: false });
    await expect(signInWithGoogle(token, NOW, verifyWithTestCertificates)).rejects.toMatchObject({
      reason: 'email-unverified',
    });
  });

  it('answers misconfigured when no Google client id is set', async () => {
    delete process.env.GOOGLE_CLIENT_ID;
    await expect(
      signInWithGoogle(makeGoogleIdToken(), NOW, verifyWithTestCertificates),
    ).rejects.toMatchObject({ reason: 'misconfigured' });
  });

  it('makes an organiser of an email listed in the bootstrap variable, whatever its case', async () => {
    process.env.ORGANISER_BOOTSTRAP_EMAILS = 'Camille@Example.fr';
    const signIn = await signInWithGoogle(makeGoogleIdToken(), NOW, verifyWithTestCertificates);
    expect(signIn.account.isOrganiser).toBe(true);
  });

  it('makes an organiser of an email listed in an edition settings row', async () => {
    await upsertOrganiserEmails({
      editionSlug: 'lepin-2027',
      organiserEmails: ['camille@example.fr'],
      updatedAt: NOW,
      updatedByAccountId: null,
    });
    const signIn = await signInWithGoogle(makeGoogleIdToken(), NOW, verifyWithTestCertificates);
    expect(signIn.account.isOrganiser).toBe(true);
  });

  it('takes a password account over on a Google sign-in for its email, and keeps its id', async () => {
    const signUp = await signUpWithPassword(CAMILLE_PASSWORD, NOW);
    await countSignInAttempt('camille@example.fr', NOW, new Date(0));
    await countSignInAttempt('camille@example.fr', NOW, new Date(0));
    const signIn = await signInWithGoogle(makeGoogleIdToken(), NOW, verifyWithTestCertificates);
    expect(signIn.account).toEqual({
      id: signUp.account.id,
      email: 'camille@example.fr',
      displayName: 'Camille Exemple',
      isOrganiser: false,
    });
    expect(await findSessionOf(signIn)).toMatchObject({ id: signUp.account.id });
    expect(await listAccountSummaries([signUp.account.id])).toMatchObject([
      { signInMethod: 'google' },
    ]);
    expect(await findSessionOf(signUp)).toBeNull();
    expect(await findPasswordCredential('camille@example.fr')).toBeNull();
    expect(await countSignInAttempt('camille@example.fr', NOW, new Date(0))).toBe(1);
    await expect(
      signInWithPassword(
        { email: CAMILLE_PASSWORD.email, password: CAMILLE_PASSWORD.password },
        NOW,
      ),
    ).rejects.toMatchObject({ reason: 'email-uses-google' });
    await expect(signUpWithPassword(CAMILLE_PASSWORD, NOW)).rejects.toMatchObject({
      reason: 'email-uses-google',
    });
    const again = await signInWithGoogle(makeGoogleIdToken(), NOW, verifyWithTestCertificates);
    expect(again.account.id).toBe(signUp.account.id);
  });

  it('makes an organiser of a taken-over password account whose email is listed', async () => {
    process.env.ORGANISER_BOOTSTRAP_EMAILS = 'camille@example.fr';
    const signUp = await signUpWithPassword(CAMILLE_PASSWORD, NOW);
    expect(signUp.account.isOrganiser).toBe(false);
    const signIn = await signInWithGoogle(makeGoogleIdToken(), NOW, verifyWithTestCertificates);
    expect(signIn.account.isOrganiser).toBe(true);
  });

  it('leaves no way into a password account created at the same instant as a first Google sign-in for its email', async () => {
    await openConnectionsForConcurrentRequests();
    const [google] = await runWithWritesToTableHeld(
      'auth_user',
      2,
      async () =>
        await Promise.allSettled([
          signInWithGoogle(makeGoogleIdToken(), NOW, verifyWithTestCertificates),
          signUpWithPassword(CAMILLE_PASSWORD, NOW),
        ]),
    );
    if (google.status !== 'fulfilled') throw new Error('the first Google sign-in was refused');
    const later = new Date(NOW.getTime() + ONE_MINUTE_MILLISECONDS);
    const signIn = await signInWithGoogle(makeGoogleIdToken(), later, verifyWithTestCertificates);
    expect(signIn.account.id).toBe(google.value.account.id);
    expect(await findPasswordCredential('camille@example.fr')).toBeNull();
    await expect(
      signInWithPassword(
        { email: CAMILLE_PASSWORD.email, password: CAMILLE_PASSWORD.password },
        later,
      ),
    ).rejects.toMatchObject({ reason: 'email-uses-google' });
  });

  it('takes a password account over on a test sign-in for its email', async () => {
    const signUp = await signUpWithPassword(CAMILLE_PASSWORD, NOW);
    const signIn = await signInWithoutGoogle(
      { subject: 'google-sub-camille', email: 'camille@example.fr', displayName: 'Camille' },
      NOW,
    );
    expect(signIn.account.id).toBe(signUp.account.id);
  });

  it('answers invalid-token when the sign-in library cannot verify the token Google signed', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ keys: [] }));
    await expect(
      signInWithGoogle(makeGoogleIdToken(), NOW, verifyWithTestCertificates),
    ).rejects.toMatchObject({ reason: 'invalid-token' });
  });

  it('gives the email to the Google account signing in, and the other one keeps its id under its new email', async () => {
    const first = await signInWithGoogle(makeGoogleIdToken(), NOW, verifyWithTestCertificates);
    const second = await signInWithGoogle(
      makeGoogleIdToken({ sub: '108000000000000000002', name: 'Camille Bis' }),
      NOW,
      verifyWithTestCertificates,
    );
    expect(second.account.id).toBe('108000000000000000002');
    expect(await findSessionOf(first)).toBeNull();
    const firstAgain = await signInWithGoogle(
      makeGoogleIdToken({ email: 'camille@new.fr' }),
      NOW,
      verifyWithTestCertificates,
    );
    expect(firstAgain.account).toMatchObject({ id: first.account.id, email: 'camille@new.fr' });
    expect(await findSessionOf(second)).toMatchObject({ id: '108000000000000000002' });
  });

  it('keeps one account per Google subject and refreshes its email and name', async () => {
    const first = await signInWithGoogle(makeGoogleIdToken(), NOW, verifyWithTestCertificates);
    const again = await signInWithGoogle(
      makeGoogleIdToken({ email: 'camille@new.fr', name: 'Cam' }),
      NOW,
      verifyWithTestCertificates,
    );
    expect(again.account).toEqual({
      ...first.account,
      email: 'camille@new.fr',
      displayName: 'Cam',
    });
    expect(await listAccountSummaries([first.account.id])).toEqual([
      { id: first.account.id, email: 'camille@new.fr', displayName: 'Cam', signInMethod: 'google' },
    ]);
  });

  it('keeps the account id of a Google sign-in made before the switch', async () => {
    await getDatabase().insert(accountsTable).values({
      id: 'uuid-taken-over-camille',
      email: 'Camille@Example.fr',
      displayName: 'Camille',
      signInMethod: 'google',
      googleSubject: '108000000000000000001',
      createdAt: NOW,
      updatedAt: NOW,
    });
    await runAccountCopyMigration();
    const signIn = await signInWithGoogle(makeGoogleIdToken(), NOW, verifyWithTestCertificates);
    expect(signIn.account).toMatchObject({
      id: 'uuid-taken-over-camille',
      email: 'camille@example.fr',
    });
    expect(await findSessionOf(signIn)).toMatchObject({ id: 'uuid-taken-over-camille' });
  });

  it('re-reads the organiser role on every request', async () => {
    const signIn = await signInWithGoogle(makeGoogleIdToken(), NOW, verifyWithTestCertificates);
    expect((await findSessionOf(signIn))?.isOrganiser).toBe(false);
    process.env.ORGANISER_BOOTSTRAP_EMAILS = 'camille@example.fr';
    expect((await findSessionOf(signIn))?.isOrganiser).toBe(true);
  });

  it('signs out by deleting the session', async () => {
    const signIn = await signInWithoutGoogle(
      { subject: 'google-sub-dominique', email: 'dominique@example.fr', displayName: 'Dominique' },
      NOW,
    );
    await signOut(readCookiePair(signIn.setCookieHeaders));
    expect(await findSessionOf(signIn)).toBeNull();
  });

  it('reports the client id and whether the test sign-in is open', () => {
    process.env.ALLOW_TEST_SEED = '1';
    expect(readSignInConfiguration()).toEqual({
      googleClientId: TEST_GOOGLE_CLIENT_ID,
      testSignIn: true,
    });
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.ALLOW_TEST_SEED;
    expect(readSignInConfiguration()).toEqual({ googleClientId: null, testSignIn: false });
  });
});
