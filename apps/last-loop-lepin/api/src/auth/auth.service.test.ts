import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { truncateAllTables } from '../../../test/database-utils';
import {
  makeGoogleIdToken,
  TEST_GOOGLE_CERTIFICATES,
  TEST_GOOGLE_CLIENT_ID,
} from '../../../test/fixtures';
import { upsertOrganiserEmails } from '../edition/edition-settings.repository';
import { findSessionAccount } from './auth.repository';
import {
  findSignedInAccount,
  readSignInConfiguration,
  signInWithGoogle,
  signInWithoutGoogle,
  signOut,
} from './auth.service';
import { type GoogleIdentityVerifier, verifyGoogleIdToken } from './google-identity.adapter';
import { signUpWithPassword } from './password-account.service';

const NOW = new Date();
const THIRTY_DAYS_MILLISECONDS = 30 * 24 * 60 * 60 * 1000;
const SECONDS_PER_HOUR = 3_600;
const MILLISECONDS_PER_SECOND = 1_000;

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

// @FollowsBlueprint test-repository-integration
describe('auth.service', () => {
  beforeEach(async () => {
    await truncateAllTables();
    process.env.GOOGLE_CLIENT_ID = TEST_GOOGLE_CLIENT_ID;
    delete process.env.ORGANISER_BOOTSTRAP_EMAILS;
  });

  afterAll(() => {
    restoreEnvironment();
  });

  it('opens a 30-day session for a verified Google account and stores the account', async () => {
    const signIn = await signInWithGoogle(makeGoogleIdToken(), NOW, verifyWithTestCertificates);
    expect(signIn.sessionId).toHaveLength(64);
    expect(signIn.expiresAt.getTime() - NOW.getTime()).toBe(THIRTY_DAYS_MILLISECONDS);
    expect(signIn.account).toEqual({
      id: '108000000000000000001',
      email: 'camille@example.fr',
      displayName: 'Camille Exemple',
      isOrganiser: false,
    });
    expect(await findSessionAccount(signIn.sessionId, NOW)).toEqual({
      id: '108000000000000000001',
      email: 'camille@example.fr',
      displayName: 'Camille Exemple',
      signInMethod: 'google',
    });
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

  it('refuses a Google sign-in for an email that has a password account', async () => {
    await signUpWithPassword(
      { email: 'Camille@Example.fr', password: 'long enough', displayName: 'Camille' },
      NOW,
    );
    await expect(
      signInWithGoogle(makeGoogleIdToken(), NOW, verifyWithTestCertificates),
    ).rejects.toMatchObject({ reason: 'email-uses-password' });
  });

  it('re-reads the organiser role on every request', async () => {
    const signIn = await signInWithGoogle(makeGoogleIdToken(), NOW, verifyWithTestCertificates);
    expect((await findSignedInAccount(signIn.sessionId, NOW))?.isOrganiser).toBe(false);
    process.env.ORGANISER_BOOTSTRAP_EMAILS = 'camille@example.fr';
    expect((await findSignedInAccount(signIn.sessionId, NOW))?.isOrganiser).toBe(true);
  });

  it('signs out by deleting the session', async () => {
    const signIn = await signInWithoutGoogle(
      { subject: 'google-sub-dominique', email: 'dominique@example.fr', displayName: 'Dominique' },
      NOW,
    );
    await signOut(signIn.sessionId);
    expect(await findSignedInAccount(signIn.sessionId, NOW)).toBeNull();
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
