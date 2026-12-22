/**
 * @vitest-environment node
 */

import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const api = {
  signInAnonymous: vi.fn(),
  signUpEmail: vi.fn(),
  signInEmail: vi.fn(),
  signInSocial: vi.fn(),
  generatePasskeyRegistrationOptions: vi.fn(),
  verifyPasskeyRegistration: vi.fn(),
  generatePasskeyAuthenticationOptions: vi.fn(),
  verifyPasskeyAuthentication: vi.fn(),
  requestPasswordReset: vi.fn(),
  resetPassword: vi.fn(),
  verifyEmail: vi.fn(),
  sendVerificationEmail: vi.fn(),
  getSession: vi.fn(),
  signOut: vi.fn(),
};

const builds: unknown[] = [];
const anonymousSettings: unknown[] = [];
const passkeySettings: unknown[] = [];
const LENT_DATABASE = { lent: 'database' };
const SEND_ACCOUNT_EMAIL = vi.fn();
const movePlayerRecords = vi.fn();

async function loadAccountHandlingDouble() {
  return await Promise.resolve({ api });
}

vi.mock('@borso/shared/account-handling/account-handling', () => ({
  createAccountHandling: (settings: unknown) => {
    builds.push(settings);
    return loadAccountHandlingDouble;
  },
  buildAnonymousPlugin: (settings: unknown) => {
    anonymousSettings.push(settings);
    return { id: 'anonymous' };
  },
  buildPasskeyPlugin: (settings: unknown) => {
    passkeySettings.push(settings);
    return { id: 'passkey' };
  },
}));

vi.mock('./accounts.repository', () => ({
  lendAccountHandlingDatabase: () => LENT_DATABASE,
  movePlayerRecords,
}));

vi.mock('./account-email.setup', () => ({
  sendingAccountEmailFrom: () => SEND_ACCOUNT_EMAIL,
}));

const PRESERVED_ENV = { ...process.env };
const SITE_ORIGIN = 'https://archipel.example';
const HEADERS = new Headers({ cookie: 'archipel_session=t.s' });
const SET_COOKIE = 'archipel_session=new.s; Path=/; HttpOnly';

function answerWithCookie<Response>(response: Response) {
  return { response, headers: new Headers([['set-cookie', SET_COOKIE]]) };
}

async function importAdapter() {
  vi.resetModules();
  builds.length = 0;
  anonymousSettings.length = 0;
  passkeySettings.length = 0;
  return await import('./account-handling.adapter');
}

const ASSERTION = {
  id: 'credential-1',
  rawId: 'credential-1',
  type: 'public-key' as const,
  clientExtensionResults: {},
  response: { clientDataJSON: 'c', authenticatorData: 'a', signature: 's' },
};

// @FollowsBlueprint test-node-adapter
describe('the Archipel account handling', () => {
  beforeEach(() => {
    process.env.WEBAUTHN_RELYING_PARTY_ID = 'archipel.example';
    process.env.WEBAUTHN_ORIGIN = SITE_ORIGIN;
    process.env.STAGE = 'prod';
    delete process.env.GOOGLE_CLIENT_ID;
    for (const double of Object.values(api)) double.mockReset();
  });

  afterAll(() => {
    process.env = PRESERVED_ENV;
  });

  it('builds one instance for the site origin, with guests, passkeys, passwords and e-mails', async () => {
    const adapter = await importAdapter();
    api.getSession.mockResolvedValue(null);
    await adapter.readSessionPlayerId(HEADERS);
    await adapter.readSessionPlayerId(HEADERS);
    expect(builds).toHaveLength(1);
    expect(builds[0]).toMatchObject({
      appName: 'Archipel',
      baseUrl: SITE_ORIGIN,
      trustedOrigins: [SITE_ORIGIN],
      database: LENT_DATABASE,
      emailField: 'email',
      allowsPasswordSignUp: true,
      sendAccountEmail: SEND_ACCOUNT_EMAIL,
      session: {
        cookieName: 'archipel_session',
        lifetimeSeconds: 400 * 24 * 60 * 60,
        sameSite: 'lax',
        secure: true,
      },
      passwordHashing: { minLength: 10, maxLength: 128 },
      userAdditionalFields: { colour: { type: 'string', required: false, input: false } },
    });
    expect(builds[0]).not.toHaveProperty('socialProviders');
    expect(builds[0]).toHaveProperty('tables.user');
    expect(builds[0]).toHaveProperty('tables.session');
    expect(builds[0]).toHaveProperty('tables.passkey');
    expect(anonymousSettings).toEqual([
      { placeholderEmailDomain: 'guest.archipel.invalid', onLink: movePlayerRecords },
    ]);
    expect(passkeySettings).toEqual([
      {
        relyingPartyId: 'archipel.example',
        origins: [SITE_ORIGIN],
        userVerification: 'preferred',
        registration: { kind: 'session' },
      },
    ]);
  });

  it('checks Google tokens for the client id the stage carries', async () => {
    process.env.GOOGLE_CLIENT_ID = 'client.apps.googleusercontent.com';
    process.env.STAGE = 'dev';
    const adapter = await importAdapter();
    api.getSession.mockResolvedValue({ user: { id: 'p1' } });
    expect(await adapter.readSessionPlayerId(HEADERS)).toBe('p1');
    expect(builds[0]).toMatchObject({
      socialProviders: { google: { clientId: 'client.apps.googleusercontent.com' } },
      session: { secure: false },
    });
  });

  it('opens a guest session and hands its cookie back', async () => {
    const adapter = await importAdapter();
    api.signInAnonymous.mockResolvedValue(answerWithCookie({ user: { id: 'guest' } }));
    expect(await adapter.startGuestSession(HEADERS)).toEqual({
      body: { playerId: 'guest' },
      cookies: [SET_COOKIE],
    });
    expect(api.signInAnonymous).toHaveBeenCalledWith({ headers: HEADERS, returnHeaders: true });
  });

  it('signs up and signs in with a password', async () => {
    const adapter = await importAdapter();
    api.signUpEmail.mockResolvedValue(answerWithCookie({ user: { id: 'p1' } }));
    api.signInEmail.mockResolvedValue(answerWithCookie({ user: { id: 'p1' } }));
    expect(
      await adapter.signUpWithPassword(
        { email: 'ada@example.org', password: 'secret-secret', name: 'Ada' },
        HEADERS,
      ),
    ).toEqual({ body: { playerId: 'p1' }, cookies: [SET_COOKIE] });
    expect(api.signUpEmail).toHaveBeenCalledWith({
      body: { email: 'ada@example.org', password: 'secret-secret', name: 'Ada' },
      headers: HEADERS,
      returnHeaders: true,
    });
    expect(
      (await adapter.signInWithPassword('ada@example.org', 'secret-secret', HEADERS)).body,
    ).toEqual({ playerId: 'p1' });
    expect(api.signInEmail).toHaveBeenCalledWith({
      body: { email: 'ada@example.org', password: 'secret-secret', rememberMe: true },
      headers: HEADERS,
      returnHeaders: true,
    });
  });

  it('signs in with a Google token, and fails loudly on an answer with no user', async () => {
    const adapter = await importAdapter();
    api.signInSocial.mockResolvedValueOnce(
      answerWithCookie({ redirect: false, user: { id: 'p2' } }),
    );
    expect(await adapter.signInWithGoogle('id-token', HEADERS)).toEqual({
      body: { playerId: 'p2' },
      cookies: [SET_COOKIE],
    });
    expect(api.signInSocial).toHaveBeenCalledWith({
      body: { provider: 'google', idToken: { token: 'id-token' } },
      headers: HEADERS,
      returnHeaders: true,
    });
    api.signInSocial.mockResolvedValueOnce(answerWithCookie({ redirect: true }));
    await expect(adapter.signInWithGoogle('id-token', HEADERS)).rejects.toThrow(
      'Google sign-in opened no session',
    );
  });

  it('registers a passkey as a discoverable credential on the session player', async () => {
    const adapter = await importAdapter();
    api.generatePasskeyRegistrationOptions.mockResolvedValue(
      answerWithCookie({
        challenge: 'c',
        authenticatorSelection: { userVerification: 'preferred' },
      }),
    );
    api.verifyPasskeyRegistration.mockResolvedValue({ userId: 'p1' });
    const started = await adapter.startPasskeyRegistration(HEADERS);
    expect(started.body).toEqual({
      challenge: 'c',
      authenticatorSelection: {
        userVerification: 'preferred',
        residentKey: 'required',
        requireResidentKey: true,
      },
    });
    expect(started.cookies).toEqual([SET_COOKIE]);
    expect(api.generatePasskeyRegistrationOptions).toHaveBeenCalledWith({
      headers: HEADERS,
      returnHeaders: true,
    });
    expect(await adapter.finishPasskeyRegistration({ id: 'x' }, HEADERS)).toEqual({
      playerId: 'p1',
    });
    expect(api.verifyPasskeyRegistration).toHaveBeenCalledWith({
      body: { response: { id: 'x' } },
      headers: HEADERS,
    });
  });

  it('signs in with a passkey', async () => {
    const adapter = await importAdapter();
    api.generatePasskeyAuthenticationOptions.mockResolvedValue(
      answerWithCookie({ challenge: 'c' }),
    );
    api.verifyPasskeyAuthentication.mockResolvedValue(answerWithCookie({ user: { id: 'p1' } }));
    expect(await adapter.startPasskeySignIn(HEADERS)).toEqual({
      body: { challenge: 'c' },
      cookies: [SET_COOKIE],
    });
    expect(api.generatePasskeyAuthenticationOptions).toHaveBeenCalledWith({
      headers: HEADERS,
      returnHeaders: true,
    });
    expect((await adapter.finishPasskeySignIn(ASSERTION, HEADERS)).body).toEqual({
      playerId: 'p1',
    });
    expect(api.verifyPasskeyAuthentication).toHaveBeenCalledWith({
      body: { response: ASSERTION },
      headers: HEADERS,
      returnHeaders: true,
    });
  });

  it('asks a reset, resets, verifies and sends the verification again', async () => {
    const adapter = await importAdapter();
    await adapter.askPasswordReset('ada@example.org');
    await adapter.resetPassword('reset-token', 'new-password');
    await adapter.verifyEmail('verify-token');
    await adapter.sendVerificationAgain('ada@example.org');
    expect(api.requestPasswordReset).toHaveBeenCalledWith({ body: { email: 'ada@example.org' } });
    expect(api.resetPassword).toHaveBeenCalledWith({
      body: { token: 'reset-token', newPassword: 'new-password' },
    });
    expect(api.verifyEmail).toHaveBeenCalledWith({ query: { token: 'verify-token' } });
    expect(api.sendVerificationEmail).toHaveBeenCalledWith({
      body: { email: 'ada@example.org' },
    });
  });

  it('reads nobody from a request with no session, and ends a session with its cookies', async () => {
    const adapter = await importAdapter();
    api.getSession.mockResolvedValue(null);
    api.signOut.mockResolvedValue(answerWithCookie({ success: true }));
    expect(await adapter.readSessionPlayerId(HEADERS)).toBeNull();
    expect(api.getSession).toHaveBeenCalledWith({ headers: HEADERS });
    expect(await adapter.endSession(HEADERS)).toEqual([SET_COOKIE]);
    expect(api.signOut).toHaveBeenCalledWith({ headers: HEADERS, returnHeaders: true });
  });
});
