import { OAuth2Client } from 'google-auth-library';
import { CertificateFormat } from 'google-auth-library/build/src/auth/oauth2client.js';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { truncateAllTables } from '../../../test/database-utils';
import {
  makeGoogleIdToken,
  TEST_GOOGLE_CERTIFICATES,
  TEST_GOOGLE_CLIENT_ID,
} from '../../../test/fixtures';
import { createApp } from '../app';
import { findSessionAccount } from './auth.repository';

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
    expect(await findSessionAccount(sessionId, new Date())).not.toBeNull();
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
    expect(await findSessionAccount(sessionId, new Date())).toBeNull();
  });

  it('POST /logout without a cookie still answers 200', async () => {
    const logout = await createApp().request('/api/auth/logout', {
      method: 'POST',
      headers: { origin: ALLOWED_ORIGIN },
    });
    expect(logout.status).toBe(200);
  });
});
