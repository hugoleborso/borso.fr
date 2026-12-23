import { OAuth2Client } from 'google-auth-library';
import { CertificateFormat } from 'google-auth-library/build/src/auth/oauth2client.js';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  organiserSessionCookie,
  runnerSessionCookie,
  truncateAllTables,
} from '../../../test/database-utils';
import {
  answerWithTestGoogleSigningKeys,
  makeGoogleIdToken,
  TEST_GOOGLE_CERTIFICATES,
  TEST_GOOGLE_CLIENT_ID,
} from '../../../test/fixtures';
import {
  forgetRecordedAccountEmails,
  listRecordedAccountEmails,
} from '@borso/shared/account-handling/recorded-account-email';
import { createApp } from '../app';
import { findSignedInAccount } from './auth.service';

async function findSessionAccount(sessionValue: string) {
  return findSignedInAccount(`lastloop_session=${sessionValue}`);
}

const failures = vi.hoisted(() => ({ reportTaggedFailure: vi.fn() }));
vi.mock(import('../helpers/observability/error-reporting.adapter'), async (importOriginal) => ({
  ...(await importOriginal()),
  reportTaggedFailure: failures.reportTaggedFailure,
}));

const signedInResponseSchema = z.object({
  account: z.object({ id: z.string(), email: z.string(), isOrganiser: z.boolean() }),
  expiresAt: z.string(),
});
const deniedResponseSchema = z.object({ error: z.string(), reason: z.string() });
const meResponseSchema = z.object({
  account: z.object({ id: z.string(), isOrganiser: z.boolean() }).nullable(),
});

const ALLOWED_ORIGIN = 'https://last-loop-lepin.borso.fr';
const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60;

function readCookieValue(setCookie: string | null, name: string): string | null {
  if (setCookie === null) return null;
  const cookie = setCookie.split(',').find((part) => part.trim().startsWith(`${name}=`));
  if (cookie === undefined) return null;
  return cookie.split(';')[0]?.split('=')[1] ?? null;
}

async function signInWithGoogleCredential(credential: string) {
  return createApp().request('/api/auth/google', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: ALLOWED_ORIGIN },
    body: JSON.stringify({ credential }),
  });
}

async function postJson(path: string, body: unknown) {
  return createApp().request(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: ALLOWED_ORIGIN },
    body: JSON.stringify(body),
  });
}

const ENVIRONMENT_NAMES = ['ALLOWED_ORIGIN', 'GOOGLE_CLIENT_ID', 'ORGANISER_BOOTSTRAP_EMAILS'];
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

// @FollowsBlueprint test-back-e2e
describe('auth controller', () => {
  beforeAll(() => {
    process.env.ALLOWED_ORIGIN = ALLOWED_ORIGIN;
  });

  beforeEach(async () => {
    await truncateAllTables();
    process.env.GOOGLE_CLIENT_ID = TEST_GOOGLE_CLIENT_ID;
    process.env.ORGANISER_BOOTSTRAP_EMAILS = 'camille@example.fr';
    vi.spyOn(OAuth2Client.prototype, 'getFederatedSignonCertsAsync').mockResolvedValue({
      certs: TEST_GOOGLE_CERTIFICATES,
      format: CertificateFormat.PEM,
    });
    vi.spyOn(globalThis, 'fetch').mockImplementation(answerWithTestGoogleSigningKeys);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    failures.reportTaggedFailure.mockClear();
  });

  afterAll(() => {
    restoreEnvironment();
  });

  it('GET /config answers the Google client id', async () => {
    const response = await createApp().request('/api/auth/config');
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ googleClientId: TEST_GOOGLE_CLIENT_ID });
  });

  it('POST /google sets a 30-day httpOnly SameSite=Lax cookie and answers the account', async () => {
    const response = await signInWithGoogleCredential(makeGoogleIdToken());
    expect(response.status).toBe(200);
    const setCookie = response.headers.get('set-cookie') ?? '';
    expect(setCookie).toMatch(/lastloop_session=/);
    expect(setCookie).toMatch(/HttpOnly/);
    expect(setCookie).toMatch(/SameSite=Lax/);
    expect(setCookie).toMatch(new RegExp(`Max-Age=${THIRTY_DAYS_SECONDS}`));
    const body = signedInResponseSchema.parse(await response.json());
    expect(body.account).toMatchObject({ email: 'camille@example.fr', isOrganiser: true });
    const sessionId = readCookieValue(setCookie, 'lastloop_session') ?? '';
    expect(await findSessionAccount(sessionId)).not.toBeNull();
  });

  it('POST /google answers 401 invalid-token for a token signed for another client', async () => {
    const response = await signInWithGoogleCredential(
      makeGoogleIdToken({ aud: 'someone-else.apps.googleusercontent.com' }),
    );
    expect(response.status).toBe(401);
    expect(deniedResponseSchema.parse(await response.json()).reason).toBe('invalid-token');
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(failures.reportTaggedFailure.mock.calls).toEqual([
      [{ name: 'GoogleSignInDenied', tags: { auth: 'invalid-token' } }],
    ]);
  });

  it('POST /google answers 403 email-unverified for an unverified Google email', async () => {
    const response = await signInWithGoogleCredential(makeGoogleIdToken({ email_verified: false }));
    expect(response.status).toBe(403);
    expect(deniedResponseSchema.parse(await response.json()).reason).toBe('email-unverified');
  });

  it('POST /google answers 500 misconfigured when no client id is set', async () => {
    delete process.env.GOOGLE_CLIENT_ID;
    const response = await signInWithGoogleCredential(makeGoogleIdToken());
    expect(response.status).toBe(500);
    expect(deniedResponseSchema.parse(await response.json()).reason).toBe('misconfigured');
  });

  it('POST /google answers 400 when the credential is missing', async () => {
    const response = await createApp().request('/api/auth/google', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: ALLOWED_ORIGIN },
      body: JSON.stringify({}),
    });
    expect(response.status).toBe(400);
  });

  it('POST /google refuses a foreign Origin with 403', async () => {
    const response = await createApp().request('/api/auth/google', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://evil.example.com' },
      body: JSON.stringify({ credential: makeGoogleIdToken() }),
    });
    expect(response.status).toBe(403);
  });

  it('GET /me answers null when signed out and the account when signed in', async () => {
    const signedOut = await createApp().request('/api/auth/me');
    expect(meResponseSchema.parse(await signedOut.json()).account).toBeNull();
    const signIn = await signInWithGoogleCredential(makeGoogleIdToken());
    const sessionId = readCookieValue(signIn.headers.get('set-cookie'), 'lastloop_session');
    const signedIn = await createApp().request('/api/auth/me', {
      headers: { cookie: `lastloop_session=${sessionId}` },
    });
    expect(meResponseSchema.parse(await signedIn.json()).account).toMatchObject({
      id: '108000000000000000001',
      isOrganiser: true,
    });
  });

  it('POST /logout deletes the session and clears the cookie', async () => {
    const signIn = await signInWithGoogleCredential(makeGoogleIdToken());
    const sessionId = readCookieValue(signIn.headers.get('set-cookie'), 'lastloop_session') ?? '';
    const logout = await createApp().request('/api/auth/logout', {
      method: 'POST',
      headers: { origin: ALLOWED_ORIGIN, cookie: `lastloop_session=${sessionId}` },
    });
    expect(logout.status).toBe(200);
    expect(logout.headers.get('set-cookie')).toMatch(/lastloop_session=;/);
    expect(await findSessionAccount(sessionId)).toBeNull();
  });

  it('POST /logout without a cookie still answers 200', async () => {
    const logout = await createApp().request('/api/auth/logout', {
      method: 'POST',
      headers: { origin: ALLOWED_ORIGIN },
    });
    expect(logout.status).toBe(200);
  });

  it('signs up with a password, signs out, then signs in with it onto the same account', async () => {
    const signUp = await postJson('/api/auth/password/sign-up', {
      email: 'lou@example.fr',
      password: 'loop after loop',
      displayName: 'Lou',
    });
    expect(signUp.status).toBe(200);
    const signUpCookie = signUp.headers.get('set-cookie') ?? '';
    expect(signUpCookie).toMatch(/HttpOnly/);
    expect(signUpCookie).toMatch(new RegExp(`Max-Age=${THIRTY_DAYS_SECONDS}`));
    const created = signedInResponseSchema.parse(await signUp.json());
    expect(created.account).toMatchObject({ email: 'lou@example.fr', isOrganiser: false });
    const signUpSession = readCookieValue(signUpCookie, 'lastloop_session') ?? '';

    await createApp().request('/api/auth/logout', {
      method: 'POST',
      headers: { origin: ALLOWED_ORIGIN, cookie: `lastloop_session=${signUpSession}` },
    });

    const signIn = await postJson('/api/auth/password/sign-in', {
      email: 'Lou@Example.fr',
      password: 'loop after loop',
    });
    expect(signIn.status).toBe(200);
    const sessionId = readCookieValue(signIn.headers.get('set-cookie'), 'lastloop_session');
    const signedIn = await createApp().request('/api/auth/me', {
      headers: { cookie: `lastloop_session=${sessionId}` },
    });
    expect(meResponseSchema.parse(await signedIn.json()).account).toMatchObject({
      id: created.account.id,
      isOrganiser: false,
    });
  });

  it('POST /password/sign-in answers 401 invalid-credentials and sets no cookie', async () => {
    const response = await postJson('/api/auth/password/sign-in', {
      email: 'ghost@example.fr',
      password: 'whatever1',
    });
    expect(response.status).toBe(401);
    expect(deniedResponseSchema.parse(await response.json()).reason).toBe('invalid-credentials');
    expect(response.headers.get('set-cookie')).toBeNull();
  });

  it('POST /password/sign-up answers 409 email-uses-google for a Google email', async () => {
    await signInWithGoogleCredential(makeGoogleIdToken());
    const response = await postJson('/api/auth/password/sign-up', {
      email: 'camille@example.fr',
      password: 'loop after loop',
      displayName: 'Camille',
    });
    expect(response.status).toBe(409);
    expect(deniedResponseSchema.parse(await response.json()).reason).toBe('email-uses-google');
  });

  it('POST /password/sign-up answers 400 for a password under 8 characters', async () => {
    const response = await postJson('/api/auth/password/sign-up', {
      email: 'lou@example.fr',
      password: 'short',
      displayName: 'Lou',
    });
    expect(response.status).toBe(400);
  });

  it('POST /password/sign-in refuses a foreign Origin with 403', async () => {
    const response = await createApp().request('/api/auth/password/sign-in', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://evil.example.com' },
      body: JSON.stringify({ email: 'lou@example.fr', password: 'loop after loop' }),
    });
    expect(response.status).toBe(403);
  });

  it('mails a reset link, takes the new password once, then answers 410 reset-link-expired', async () => {
    forgetRecordedAccountEmails();
    const lou = { email: 'lou@example.fr', password: 'loop after loop' };
    await postJson('/api/auth/password/sign-up', { ...lou, displayName: 'Lou' });
    const asked = await postJson('/api/auth/password/reset-request', { email: 'Lou@Example.fr' });
    const askedForNobody = await postJson('/api/auth/password/reset-request', {
      email: 'ghost@example.fr',
    });
    expect([asked.status, askedForNobody.status]).toEqual([200, 200]);
    expect(await askedForNobody.text()).toBe(await asked.text());
    expect(listRecordedAccountEmails()).toHaveLength(1);
    const token = /reset=(\S+)/.exec(listRecordedAccountEmails()[0]?.text ?? '')?.[1];
    const choice = { token, password: 'one more loop' };
    expect((await postJson('/api/auth/password/reset', choice)).status).toBe(200);
    const signIn = await postJson('/api/auth/password/sign-in', {
      email: lou.email,
      password: choice.password,
    });
    expect(signIn.status).toBe(200);
    const again = await postJson('/api/auth/password/reset', choice);
    expect(again.status).toBe(410);
    expect(deniedResponseSchema.parse(await again.json()).reason).toBe('reset-link-expired');
  });

  it('signs out the browser that chose the password, even when another account was signed in on it', async () => {
    forgetRecordedAccountEmails();
    await postJson('/api/auth/password/sign-up', {
      email: 'lou@example.fr',
      password: 'loop after loop',
      displayName: 'Lou',
    });
    await postJson('/api/auth/password/reset-request', { email: 'lou@example.fr' });
    const token = /reset=(\S+)/.exec(listRecordedAccountEmails()[0]?.text ?? '')?.[1];
    const otherSignIn = await signInWithGoogleCredential(makeGoogleIdToken());
    const otherSession = readCookieValue(otherSignIn.headers.get('set-cookie'), 'lastloop_session');
    const choose = async () =>
      createApp().request('/api/auth/password/reset', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: ALLOWED_ORIGIN,
          cookie: `lastloop_session=${otherSession}`,
        },
        body: JSON.stringify({ token, password: 'one more loop' }),
      });
    expect(await findSessionAccount(otherSession ?? '')).not.toBeNull();
    const chosen = await choose();
    expect(chosen.status).toBe(200);
    expect(chosen.headers.get('set-cookie')).toMatch(/^lastloop_session=;.*Max-Age=0/);
    expect(await findSessionAccount(otherSession ?? '')).toBeNull();
  });

  it('leaves the browser signed in when the link is refused', async () => {
    const cookie = await runnerSessionCookie();
    const refused = await createApp().request('/api/auth/password/reset', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: ALLOWED_ORIGIN, cookie },
      body: JSON.stringify({ token: 'unknown', password: 'one more loop' }),
    });
    expect(refused.status).toBe(410);
    expect(refused.headers.get('set-cookie')).toBeNull();
    expect(await findSignedInAccount(cookie)).not.toBeNull();
  });

  it.each([
    ['unknown', 'unknown'],
    ['longer than any token', 'x'.repeat(200)],
    ['cut to nothing', ''],
    ['holding a character no token has', 'abc\u0000def'],
  ])('answers 410 reset-link-expired to a link that is %s', async (_case, token) => {
    const refused = await postJson('/api/auth/password/reset', {
      token,
      password: 'one more loop',
    });
    expect(refused.status).toBe(410);
    expect(deniedResponseSchema.parse(await refused.json()).reason).toBe('reset-link-expired');
  });

  it('POST /password/reset-request answers 409 for a Google email and 429 past 5 requests', async () => {
    await signInWithGoogleCredential(makeGoogleIdToken());
    const requestPath = '/api/auth/password/reset-request';
    const camille = { email: 'camille@example.fr' };
    for (let request = 0; request < 5; request += 1) {
      const refused = await postJson(requestPath, camille);
      expect(refused.status).toBe(409);
      expect(deniedResponseSchema.parse(await refused.json()).reason).toBe('email-uses-google');
    }
    const tooMany = await postJson(requestPath, camille);
    expect(tooMany.status).toBe(429);
    expect(deniedResponseSchema.parse(await tooMany.json()).reason).toBe('too-many-attempts');
  });

  it.each([
    ['/api/auth/password/reset-request', { email: 'lou@example.fr' }],
    ['/api/auth/password/reset', { token: 'token', password: 'loop after loop' }],
  ])('POST %s refuses a foreign Origin with 403', async (path, body) => {
    const response = await createApp().request(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://evil.example.com' },
      body: JSON.stringify(body),
    });
    expect(response.status).toBe(403);
  });

  it('serves the recorded e-mails nowhere but on the development server', async () => {
    expect((await createApp().request('/api/dev/account-emails')).status).toBe(404);
  });

  it('POST /google takes over the password account of its email, then the password answers 409 email-uses-google', async () => {
    const camille = { email: 'camille@example.fr', password: 'loop after loop' };
    const signUp = await postJson('/api/auth/password/sign-up', {
      ...camille,
      displayName: 'Camille',
    });
    const passwordAccountId = signedInResponseSchema.parse(await signUp.json()).account.id;
    const response = await signInWithGoogleCredential(makeGoogleIdToken());
    expect(response.status).toBe(200);
    expect(signedInResponseSchema.parse(await response.json()).account.id).toBe(passwordAccountId);
    const passwordSignIn = await postJson('/api/auth/password/sign-in', camille);
    expect(passwordSignIn.status).toBe(409);
    expect(deniedResponseSchema.parse(await passwordSignIn.json()).reason).toBe(
      'email-uses-google',
    );
  });

  it('lets an organiser set a temporary password that its owner must replace at sign-in', async () => {
    await postJson('/api/auth/password/sign-up', {
      email: 'lou@example.fr',
      password: 'loop after loop',
      displayName: 'Lou',
    });
    const reset = await createApp().request('/api/admin/password-accounts/reset', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: ALLOWED_ORIGIN,
        cookie: await organiserSessionCookie(),
      },
      body: JSON.stringify({ email: 'lou@example.fr', temporaryPassword: 'temporary-123' }),
    });
    expect(reset.status).toBe(200);
    const required = await postJson('/api/auth/password/sign-in', {
      email: 'lou@example.fr',
      password: 'temporary-123',
    });
    expect(required.status).toBe(409);
    expect(deniedResponseSchema.parse(await required.json()).reason).toBe(
      'password-change-required',
    );
    const chosen = await postJson('/api/auth/password/sign-in', {
      email: 'lou@example.fr',
      password: 'temporary-123',
      newPassword: 'my own choice',
    });
    expect(chosen.status).toBe(200);
  });

  it('answers 404 to an organiser resetting a Google account', async () => {
    await signInWithGoogleCredential(makeGoogleIdToken());
    const reset = await createApp().request('/api/admin/password-accounts/reset', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: ALLOWED_ORIGIN,
        cookie: await organiserSessionCookie(),
      },
      body: JSON.stringify({ email: 'camille@example.fr', temporaryPassword: 'temporary-123' }),
    });
    expect(reset.status).toBe(404);
  });

  it('refuses a reset by a runner with 403 and by a signed-out visitor with 401', async () => {
    const body = JSON.stringify({ email: 'lou@example.fr', temporaryPassword: 'temporary-123' });
    const byRunner = await createApp().request('/api/admin/password-accounts/reset', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: ALLOWED_ORIGIN,
        cookie: await runnerSessionCookie(),
      },
      body,
    });
    expect(byRunner.status).toBe(403);
    const signedOut = await createApp().request('/api/admin/password-accounts/reset', {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: ALLOWED_ORIGIN },
      body,
    });
    expect(signedOut.status).toBe(401);
  });

  it('refuses a reset by a password account whose email is on the organiser list with 403', async () => {
    const signUp = await postJson('/api/auth/password/sign-up', {
      email: 'camille@example.fr',
      password: 'loop after loop',
      displayName: 'Camille',
    });
    const sessionId = readCookieValue(signUp.headers.get('set-cookie'), 'lastloop_session');
    const reset = await createApp().request('/api/admin/password-accounts/reset', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: ALLOWED_ORIGIN,
        cookie: `lastloop_session=${sessionId}`,
      },
      body: JSON.stringify({ email: 'camille@example.fr', temporaryPassword: 'temporary-123' }),
    });
    expect(reset.status).toBe(403);
  });
});
