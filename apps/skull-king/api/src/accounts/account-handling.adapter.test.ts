/**
 * @vitest-environment node
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

interface CapturedPasskeySettings {
  readonly registration: {
    readonly resolveUser: (input: { readonly context?: string | null }) => {
      readonly id: string;
      readonly name: string;
    };
    readonly afterVerification: (input: {
      readonly user: { readonly id: string };
    }) => Promise<{ readonly userId: string }>;
  };
}

const captured: { passkey: CapturedPasskeySettings | null; builds: unknown[] } = {
  passkey: null,
  builds: [],
};

const api = {
  generatePasskeyRegistrationOptions: vi.fn(),
  verifyPasskeyRegistration: vi.fn(),
  generatePasskeyAuthenticationOptions: vi.fn(),
  verifyPasskeyAuthentication: vi.fn(),
  getSession: vi.fn(),
  signOut: vi.fn(),
};

async function loadAccountHandlingDouble() {
  return await Promise.resolve({ api });
}

const createAccountHandling = vi.fn((settings: unknown) => {
  captured.builds.push(settings);
  return loadAccountHandlingDouble;
});
const insertMember = vi.fn<(member: unknown) => Promise<void>>();
const deleteMember = vi.fn<(memberId: string) => Promise<void>>();
const LENT_DATABASE = { lent: 'database' };

vi.mock('@borso/shared/account-handling/account-handling', () => ({
  createAccountHandling,
  buildPasskeyPlugin: (settings: CapturedPasskeySettings) => {
    captured.passkey = settings;
    return { id: 'passkey', settings };
  },
}));

vi.mock('./accounts.repository', () => ({
  insertMember,
  deleteMember,
  lendAccountHandlingDatabase: () => LENT_DATABASE,
}));

const {
  endSession,
  finishPasskeyRegistration,
  finishPasskeySignIn,
  readSessionMemberId,
  startPasskeyRegistration,
  startPasskeySignIn,
} = await import('./account-handling.adapter');
const { authUserTable } = await import('./accounts.schema');

const PRESERVED_ENV = {
  relyingPartyId: process.env.WEBAUTHN_RELYING_PARTY_ID,
  origin: process.env.WEBAUTHN_ORIGIN,
};
const SITE_ORIGIN = 'https://skull-king.example';
const MEMBER_ID = '11111111-1111-4111-8111-111111111111';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u;
const MARK = { name: 'Hugo', icon: 'skull', color: 'gold' } as const;
const SESSION = 'skull_king_session=token.signature';
const CHALLENGE = 'better-auth.better-auth-passkey=verification.signature';
const ASSERTION = {
  id: 'credential-1',
  rawId: 'credential-1',
  type: 'public-key',
  clientExtensionResults: {},
  response: { clientDataJSON: 'client-data', authenticatorData: 'data', signature: 'signature' },
} as const;

function answerHeaders(...cookies: string[]): Headers {
  const headers = new Headers();
  for (const cookie of cookies) headers.append('set-cookie', cookie);
  return headers;
}

function requestHeaders(cookie: string): Headers {
  return new Headers({ cookie, origin: SITE_ORIGIN });
}

function readPasskeySettings(): CapturedPasskeySettings {
  if (captured.passkey === null) throw new Error('the passkey plugin was never built');
  return captured.passkey;
}

// @FollowsBlueprint test-node-adapter
describe('account-handling.adapter', () => {
  beforeAll(() => {
    process.env.WEBAUTHN_RELYING_PARTY_ID = 'skull-king.example';
    process.env.WEBAUTHN_ORIGIN = SITE_ORIGIN;
  });

  afterAll(() => {
    process.env.WEBAUTHN_RELYING_PARTY_ID = PRESERVED_ENV.relyingPartyId;
    process.env.WEBAUTHN_ORIGIN = PRESERVED_ENV.origin;
  });

  beforeEach(() => {
    vi.clearAllMocks();
    insertMember.mockResolvedValue(undefined);
    deleteMember.mockResolvedValue(undefined);
  });

  it('builds one instance for the app, with the relying party, cookie and tables of today', async () => {
    api.generatePasskeyAuthenticationOptions.mockResolvedValue({
      response: { challenge: 'a-challenge' },
      headers: answerHeaders(),
    });

    await startPasskeySignIn();
    await startPasskeySignIn();

    expect(captured.builds).toHaveLength(1);
    expect(captured.builds[0]).toMatchObject({
      appName: 'Skull King',
      baseUrl: SITE_ORIGIN,
      trustedOrigins: [SITE_ORIGIN],
      database: LENT_DATABASE,
      emailField: 'username',
      session: {
        cookieName: 'skull_king_session',
        lifetimeSeconds: 2_592_000,
        sameSite: 'none',
        secure: true,
      },
    });
    expect(captured.builds[0]).toHaveProperty('tables.session');
    expect(captured.builds[0]).toHaveProperty('tables.user', authUserTable);
    expect(readPasskeySettings()).toMatchObject({
      relyingPartyId: 'skull-king.example',
      origins: [SITE_ORIGIN],
      userVerification: 'preferred',
      registration: { kind: 'resolved' },
    });
  });

  it('asks for a discoverable passkey named after the member, and hands back the challenge cookie', async () => {
    api.generatePasskeyRegistrationOptions.mockResolvedValue({
      response: { challenge: 'a-challenge', authenticatorSelection: { residentKey: 'preferred' } },
      headers: answerHeaders(CHALLENGE),
    });

    const started = await startPasskeyRegistration('Hugo');

    expect(api.generatePasskeyRegistrationOptions).toHaveBeenCalledWith({
      query: { name: 'Hugo', context: 'Hugo' },
      returnHeaders: true,
    });
    expect(started).toEqual({
      body: {
        challenge: 'a-challenge',
        authenticatorSelection: { residentKey: 'required', requireResidentKey: true },
      },
      cookies: [CHALLENGE],
    });
  });

  it('names a new member with a fresh id and the name the phone typed', () => {
    const { resolveUser } = readPasskeySettings().registration;

    expect(resolveUser({ context: 'Hugo' })).toEqual({
      id: expect.stringMatching(UUID),
      name: 'Hugo',
    });
    expect(resolveUser({}).name).toBe('');
    expect(resolveUser({ context: 'Hugo' }).id).not.toBe(resolveUser({ context: 'Hugo' }).id);
  });

  it('stores the member with its mark and a login of name and id, then signs it in', async () => {
    const stored: unknown[] = [];
    api.verifyPasskeyRegistration.mockImplementation(async () => {
      stored.push(
        await readPasskeySettings().registration.afterVerification({ user: { id: MEMBER_ID } }),
      );
      return { response: { userId: MEMBER_ID }, headers: answerHeaders(SESSION) };
    });

    const finished = await finishPasskeyRegistration(
      MARK,
      { id: 'credential-1' },
      requestHeaders(`${SESSION}; ${CHALLENGE}`),
    );

    expect(finished).toEqual({ body: { memberId: MEMBER_ID }, cookies: [SESSION] });
    expect(stored).toEqual([{ userId: MEMBER_ID }]);
    expect(insertMember).toHaveBeenCalledWith({
      account: { id: MEMBER_ID, ...MARK, createdAt: expect.any(Date) },
      username: `Hugo-${MEMBER_ID}`,
    });
    const [call] = api.verifyPasskeyRegistration.mock.calls;
    expect(call?.[0]).toMatchObject({
      body: { response: { id: 'credential-1' }, createSession: true },
      returnHeaders: true,
    });
    expect(call?.[0].headers.get('cookie')).toBe(CHALLENGE);
    expect(call?.[0].headers.get('origin')).toBe(SITE_ORIGIN);
    expect(deleteMember).not.toHaveBeenCalled();
  });

  it('passes a refusal on untouched when no member was stored yet', async () => {
    const refusal = new Error('refused');
    api.verifyPasskeyRegistration.mockRejectedValue(refusal);

    await expect(finishPasskeyRegistration(MARK, {}, requestHeaders(CHALLENGE))).rejects.toBe(
      refusal,
    );
    expect(deleteMember).not.toHaveBeenCalled();
  });

  it('deletes the member again when its first passkey cannot be stored', async () => {
    const storage = new Error('duplicate credential');
    api.verifyPasskeyRegistration.mockImplementation(async () => {
      await readPasskeySettings().registration.afterVerification({ user: { id: MEMBER_ID } });
      throw storage;
    });

    const failure = finishPasskeyRegistration(MARK, {}, requestHeaders(CHALLENGE));

    await expect(failure).rejects.toThrow('the first passkey of a new member could not be stored');
    await expect(failure).rejects.toHaveProperty('cause', storage);
    expect(deleteMember).toHaveBeenCalledWith(MEMBER_ID);
  });

  it('answers the sign-in options and their challenge cookie', async () => {
    api.generatePasskeyAuthenticationOptions.mockResolvedValue({
      response: { challenge: 'a-challenge' },
      headers: answerHeaders(CHALLENGE),
    });

    expect(await startPasskeySignIn()).toEqual({
      body: { challenge: 'a-challenge' },
      cookies: [CHALLENGE],
    });
    expect(api.generatePasskeyAuthenticationOptions).toHaveBeenCalledWith({ returnHeaders: true });
  });

  it('signs a member in with the passkey it answered', async () => {
    const headers = requestHeaders(CHALLENGE);
    api.verifyPasskeyAuthentication.mockResolvedValue({
      response: { user: { id: MEMBER_ID } },
      headers: answerHeaders(SESSION),
    });

    expect(await finishPasskeySignIn(ASSERTION, headers)).toEqual({
      body: { memberId: MEMBER_ID },
      cookies: [SESSION],
    });
    expect(api.verifyPasskeyAuthentication).toHaveBeenCalledWith({
      body: { response: ASSERTION },
      headers,
      returnHeaders: true,
    });
  });

  it('reads a guest without asking for a session at all', async () => {
    expect(await readSessionMemberId(requestHeaders(CHALLENGE))).toBeNull();
    expect(api.getSession).not.toHaveBeenCalled();
  });

  it('reads the member of a live session, and nobody for a session that ended', async () => {
    const headers = requestHeaders(SESSION);
    api.getSession.mockResolvedValueOnce({ user: { id: MEMBER_ID } }).mockResolvedValueOnce(null);

    expect(await readSessionMemberId(headers)).toBe(MEMBER_ID);
    expect(await readSessionMemberId(headers)).toBeNull();
    expect(api.getSession).toHaveBeenCalledWith({ headers });
  });

  it('ends the session and hands back the cookie that clears it', async () => {
    const headers = requestHeaders(SESSION);
    api.signOut.mockResolvedValue({ headers: answerHeaders('skull_king_session=; Max-Age=0') });

    expect(await endSession(headers)).toEqual(['skull_king_session=; Max-Age=0']);
    expect(api.signOut).toHaveBeenCalledWith({ headers, returnHeaders: true });
  });
});
