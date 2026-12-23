/**
 * @vitest-environment node
 */

import { createHmac } from 'node:crypto';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  closeSession,
  openGoogleSession,
  openPasswordSession,
  openSessionWithoutCredential,
  readSessionAccountId,
  sendPasswordResetEmail,
} from './account-handling.adapter';
import { sharedAccountHandlingTables } from '@borso/shared/account-handling/account-handling-schema';
import { authUserTable } from './auth.schema';
import { hashWithFreshSalt } from './password-hash.utils';

const SIGNING_SECRET = 'test-signing-secret';

const fake = vi.hoisted(() => ({
  api: {
    signInEmail: vi.fn(),
    signInSocial: vi.fn(),
    getSession: vi.fn(),
    requestPasswordReset: vi.fn(),
    signOut: vi.fn(),
  },
  createSession: vi.fn(),
  database: { name: 'first database' },
  builtWith: new Array<unknown>(),
}));

vi.mock('@borso/shared/account-handling/account-handling', () => ({
  createAccountHandling: (options: unknown) => {
    fake.builtWith.push(options);
    return async () => ({
      api: fake.api,
      $context: Promise.resolve({
        secret: 'test-signing-secret',
        internalAdapter: { createSession: fake.createSession },
      }),
    });
  },
}));

vi.mock('./account-email.setup', () => ({
  sendingAccountEmailFrom: (siteOrigin: string) => `e-mails linking to ${siteOrigin}`,
}));

vi.mock('./auth.repository', () => ({ readAccountDatabase: () => fake.database }));

type VerifyPassword = (input: { hash: string; password: string }) => Promise<boolean>;

const builtOptionsSchema = z.object({
  baseUrl: z.string(),
  trustedOrigins: z.array(z.string()),
  socialProviders: z.unknown().optional(),
  session: z.object({ secure: z.boolean(), cookieName: z.string() }),
  passwordHashing: z.object({
    verify: z.custom<VerifyPassword>((value) => typeof value === 'function'),
    minLength: z.number(),
    maxLength: z.number(),
  }),
});

function lastBuiltOptions() {
  return builtOptionsSchema.parse(fake.builtWith.at(-1));
}

const callWithHeadersSchema = z.tuple([z.object({ headers: z.instanceof(Headers) })]);

function readCookieHeaderOfCall(calls: readonly unknown[]): string | null {
  return callWithHeadersSchema.parse(calls[0])[0].headers.get('cookie');
}

function refusal(code: string): unknown {
  return { status: 'UNAUTHORIZED', body: { code, message: 'refused' } };
}

function signedIn(token: unknown): unknown {
  const headers = new Headers();
  headers.append('set-cookie', 'lastloop_session=signed; Path=/');
  headers.append('set-cookie', 'other=1');
  return { headers, response: { token, redirect: false } };
}

const ENVIRONMENT_NAMES = ['GOOGLE_CLIENT_ID', 'ALLOWED_ORIGIN', 'STAGE'];
const originalEnvironment = new Map(ENVIRONMENT_NAMES.map((name) => [name, process.env[name]]));

describe('account-handling.adapter', () => {
  beforeEach(() => {
    process.env.STAGE = 'dev';
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.ALLOWED_ORIGIN;
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  afterAll(() => {
    for (const [name, value] of originalEnvironment) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  it('opens a password session and hands back its token and every cookie it set', async () => {
    fake.api.signInEmail.mockResolvedValue(signedIn('token-1'));
    expect(await openPasswordSession('lou@example.fr', 'loop after loop')).toEqual({
      outcome: 'opened',
      session: {
        token: 'token-1',
        setCookieHeaders: ['lastloop_session=signed; Path=/', 'other=1'],
      },
    });
    expect(fake.api.signInEmail).toHaveBeenCalledWith({
      body: { email: 'lou@example.fr', password: 'loop after loop', rememberMe: true },
      returnHeaders: true,
    });
  });

  it('turns a refusal the site has a message for into its reason', async () => {
    fake.api.signInEmail.mockRejectedValue(refusal('INVALID_EMAIL_OR_PASSWORD'));
    expect(await openPasswordSession('lou@example.fr', 'wrong')).toEqual({
      outcome: 'refused',
      reason: 'invalid-credentials',
    });
  });

  it('lets an unknown refusal and an error with no code through', async () => {
    fake.api.signInEmail.mockRejectedValueOnce(refusal('SOMETHING_NEW'));
    await expect(openPasswordSession('lou@example.fr', 'x')).rejects.toEqual(
      refusal('SOMETHING_NEW'),
    );
    const outage = new Error('database unreachable');
    fake.api.signInEmail.mockRejectedValueOnce(outage);
    await expect(openPasswordSession('lou@example.fr', 'x')).rejects.toBe(outage);
  });

  it('refuses an answer that carries no session token', async () => {
    fake.api.signInEmail.mockResolvedValue(signedIn(undefined));
    await expect(openPasswordSession('lou@example.fr', 'x')).rejects.toThrow();
  });

  it('opens a Google session from the ID token the button handed over', async () => {
    fake.api.signInSocial.mockResolvedValue(signedIn('token-2'));
    expect(await openGoogleSession('id-token')).toMatchObject({
      outcome: 'opened',
      session: { token: 'token-2' },
    });
    expect(fake.api.signInSocial).toHaveBeenCalledWith({
      body: { provider: 'google', idToken: { token: 'id-token' } },
      returnHeaders: true,
    });
    fake.api.signInSocial.mockRejectedValue(refusal('INVALID_TOKEN'));
    expect(await openGoogleSession('id-token')).toEqual({
      outcome: 'refused',
      reason: 'invalid-token',
    });
  });

  it('opens a session with no credential behind a cookie signed with the shared secret', async () => {
    fake.createSession.mockResolvedValue({ token: 'session-token' });
    const opened = await openSessionWithoutCredential('google-sub-camille');
    expect(fake.createSession).toHaveBeenCalledWith('google-sub-camille');
    expect(opened.token).toBe('session-token');
    const signature = createHmac('sha256', SIGNING_SECRET).update('session-token').digest('base64');
    const [setCookieHeader] = opened.setCookieHeaders;
    const [pair, ...attributes] = (setCookieHeader ?? '').split('; ');
    expect(pair).toBe(`lastloop_session=${encodeURIComponent(`session-token.${signature}`)}`);
    expect(attributes).toEqual(
      expect.arrayContaining(['Max-Age=2592000', 'Path=/', 'HttpOnly', 'SameSite=Lax']),
    );
    expect(attributes).not.toContain('Secure');
  });

  it('marks the cookie Secure outside the dev stage', async () => {
    process.env.STAGE = 'prod';
    fake.createSession.mockResolvedValue({ token: 'session-token' });
    const opened = await openSessionWithoutCredential('google-sub-camille');
    expect(opened.setCookieHeaders[0]).toContain('Secure');
    expect(lastBuiltOptions().session.secure).toBe(true);
  });

  it('reads the account behind a session cookie, and none when there is no session', async () => {
    fake.api.getSession.mockResolvedValueOnce({ user: { id: 'google-sub-camille' } });
    expect(await readSessionAccountId('lastloop_session=abc')).toBe('google-sub-camille');
    expect(readCookieHeaderOfCall(fake.api.getSession.mock.calls)).toBe('lastloop_session=abc');
    fake.api.getSession.mockResolvedValueOnce(null);
    expect(await readSessionAccountId('lastloop_session=abc')).toBeNull();
  });

  it('asks Better Auth to mail a reset link to the address', async () => {
    await sendPasswordResetEmail('lou@example.fr');
    expect(fake.api.requestPasswordReset).toHaveBeenCalledWith({
      body: { email: 'lou@example.fr' },
    });
  });

  it('closes the session the cookie names', async () => {
    await closeSession('lastloop_session=abc');
    expect(readCookieHeaderOfCall(fake.api.signOut.mock.calls)).toBe('lastloop_session=abc');
  });

  it('builds one instance per database and settings, with Google only when a client id is set', async () => {
    fake.api.getSession.mockResolvedValue(null);
    process.env.STAGE = 'preview';
    await readSessionAccountId('a=1');
    const builtBefore = fake.builtWith.length;
    await readSessionAccountId('a=1');
    expect(fake.builtWith).toHaveLength(builtBefore);
    expect(lastBuiltOptions()).toMatchObject({
      baseUrl: 'http://localhost',
      trustedOrigins: [],
      session: { cookieName: 'lastloop_session', secure: true },
    });
    expect(lastBuiltOptions().socialProviders).toBeUndefined();

    process.env.GOOGLE_CLIENT_ID = 'client.apps.googleusercontent.com';
    process.env.ALLOWED_ORIGIN = 'https://lepin.example.fr, https://other.example.fr';
    await readSessionAccountId('a=1');
    expect(fake.builtWith).toHaveLength(builtBefore + 1);
    expect(lastBuiltOptions()).toMatchObject({
      baseUrl: 'https://lepin.example.fr',
      trustedOrigins: ['https://lepin.example.fr', 'https://other.example.fr'],
      socialProviders: { google: { clientId: 'client.apps.googleusercontent.com' } },
    });

    fake.database = { name: 'second database' };
    await readSessionAccountId('a=1');
    expect(fake.builtWith).toHaveLength(builtBefore + 2);
  });

  it('points the links of its e-mails at the first allowed origin, the stage of the site', async () => {
    fake.api.getSession.mockResolvedValue(null);
    process.env.ALLOWED_ORIGIN = 'https://stage.example.fr, https://other.example.fr';
    await readSessionAccountId('a=1');
    expect(fake.builtWith.at(-1)).toMatchObject({
      sendAccountEmail: 'e-mails linking to https://stage.example.fr',
    });
  });

  it('hands Better Auth the app tables, the email column, a Lax cookie and the password-change flag', async () => {
    fake.api.getSession.mockResolvedValue(null);
    await readSessionAccountId('a=1');
    expect(fake.builtWith.at(-1)).toMatchObject({
      appName: 'Last Loop Lépin',
      tables: { user: authUserTable, ...sharedAccountHandlingTables },
      emailField: 'email',
      session: { sameSite: 'lax', lifetimeSeconds: 2_592_000 },
      userAdditionalFields: {
        mustChoosePassword: { type: 'boolean', input: false, required: false, defaultValue: false },
      },
      plugins: [],
    });
  });

  it('verifies a password against the scrypt hash the app has always stored', async () => {
    fake.database = { name: 'database of the password check' };
    fake.api.getSession.mockResolvedValue(null);
    await readSessionAccountId('a=1');
    const { passwordHashing } = lastBuiltOptions();
    const hash = await hashWithFreshSalt('loop after loop');
    expect(await passwordHashing.verify({ hash, password: 'loop after loop' })).toBe(true);
    expect(await passwordHashing.verify({ hash, password: 'loop after loop!' })).toBe(false);
    expect([passwordHashing.minLength, passwordHashing.maxLength]).toEqual([8, 128]);
  });
});
