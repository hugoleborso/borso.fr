/**
 * @vitest-environment node
 */

import { verifyPassword } from 'better-auth/crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const api = {
  signUpEmail: vi.fn(),
  signInUsername: vi.fn(),
  getSession: vi.fn(),
  signOut: vi.fn(),
  oauth2Consent: vi.fn(),
};
const oauthRequests: unknown[] = [];

const builds: unknown[] = [];
const usernameSettings: unknown[] = [];
const LENT_DATABASE = { lent: 'database' };

async function loadAccountHandlingDouble() {
  return await Promise.resolve({ api });
}

vi.mock('@borso/shared/account-handling/account-handling', () => ({
  createAccountHandling: (settings: unknown) => {
    builds.push(settings);
    return loadAccountHandlingDouble;
  },
  buildUsernamePlugin: (settings: unknown) => {
    usernameSettings.push(settings);
    return { id: 'username' };
  },
}));

vi.mock('../oauth/oauth-server.adapter', () => ({
  buildOAuthServerPlugin: (consentPage: string) => ({ id: 'oauth-provider', consentPage }),
}));

vi.mock('../oauth/oauth-request.adapter', () => ({
  answerOAuthRequestWith: async (...call: readonly unknown[]) => {
    oauthRequests.push(call);
    return await Promise.resolve(new Response('answered'));
  },
}));

vi.mock('./accounts.repository', () => ({
  lendAccountHandlingDatabase: () => LENT_DATABASE,
}));

const ISSUER = 'https://api.mois-du-daron.example';
const SITE_ORIGIN = 'https://mois-du-daron.example';
const HEADERS = new Headers({ cookie: 'mois_du_daron_session=t.s' });
const SET_COOKIE = 'mois_du_daron_session=new.s; Path=/; HttpOnly';

function answerWithCookie<Response>(response: Response) {
  return { response, headers: new Headers([['set-cookie', SET_COOKIE]]) };
}

async function importAdapter() {
  vi.resetModules();
  builds.length = 0;
  usernameSettings.length = 0;
  return await import('./account-handling.adapter');
}

// @FollowsBlueprint test-node-adapter
describe('the account handling of Mois du daron', () => {
  beforeEach(() => {
    vi.stubEnv('OAUTH_ISSUER', ISSUER);
    vi.stubEnv('OAUTH_CONSENT_ORIGIN', SITE_ORIGIN);
    vi.stubEnv('STAGE', 'prod');
    for (const double of Object.values(api)) double.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('builds one instance, with pseudos, passwords and a strict cookie of 90 days', async () => {
    const adapter = await importAdapter();
    api.getSession.mockResolvedValue(null);
    await adapter.findSessionMemberId(HEADERS);
    await adapter.findSessionMemberId(HEADERS);
    expect(builds).toHaveLength(1);
    expect(builds[0]).toMatchObject({
      appName: 'Mois du daron',
      baseUrl: ISSUER,
      trustedOrigins: [SITE_ORIGIN, ISSUER],
      database: LENT_DATABASE,
      emailField: 'email',
      allowsPasswordSignUp: true,
      session: {
        cookieName: 'mois_du_daron_session',
        lifetimeSeconds: 90 * 24 * 60 * 60,
        sameSite: 'strict',
        secure: true,
      },
      passwordHashing: { minLength: 8, maxLength: 128 },
      plugins: [{ id: 'username' }, { id: 'oauth-provider', consentPage: `${SITE_ORIGIN}/` }],
    });
    expect(builds[0]).toHaveProperty('tables.user');
    expect(builds[0]).toHaveProperty('tables.session');
    expect(usernameSettings).toEqual([expect.objectContaining({ minLength: 2, maxLength: 24 })]);
  });

  it('lets a sign-up set the goal, and never the admin right or the photo', async () => {
    const adapter = await importAdapter();
    api.getSession.mockResolvedValue(null);
    await adapter.findSessionMemberId(HEADERS);
    expect(builds[0]).toMatchObject({
      userAdditionalFields: {
        goalPoints: { type: 'number', required: true },
        isAdmin: { type: 'boolean', required: false, defaultValue: false, input: false },
        photoKey: { type: 'string', required: false, input: false },
      },
    });
  });

  it('sends the cookie over plain http on a developer machine, where site and API are one origin', async () => {
    vi.stubEnv('STAGE', 'dev');
    vi.stubEnv('OAUTH_ISSUER', SITE_ORIGIN);
    const adapter = await importAdapter();
    api.getSession.mockResolvedValue({ user: { id: 'member-1' } });
    expect(await adapter.findSessionMemberId(HEADERS)).toBe('member-1');
    expect(api.getSession).toHaveBeenCalledWith({ headers: HEADERS });
    expect(builds[0]).toMatchObject({
      trustedOrigins: [SITE_ORIGIN],
      session: { secure: false },
    });
  });

  it.each(['OAUTH_ISSUER', 'OAUTH_CONSENT_ORIGIN'])(
    'fails loudly when %s is not set',
    async (variableName) => {
      vi.stubEnv(variableName, '');
      const adapter = await importAdapter();
      await expect(adapter.findSessionMemberId(HEADERS)).rejects.toThrow(
        `${variableName} is not set`,
      );
    },
  );

  it('signs up with the pseudo as typed, the goal and a placeholder address of its own', async () => {
    const adapter = await importAdapter();
    api.signUpEmail.mockResolvedValue(answerWithCookie({ user: { id: 'member-1' } }));
    const signUp = { pseudo: 'Papa Poule', password: 'tournevis', goalPoints: 300 };
    expect(await adapter.signUpWithPseudo(signUp, HEADERS)).toEqual({
      memberId: 'member-1',
      cookies: [SET_COOKIE],
    });
    await adapter.signUpWithPseudo(signUp, HEADERS);
    expect(api.signUpEmail).toHaveBeenCalledWith({
      body: {
        email: expect.stringMatching(/^[0-9a-f-]{36}@member\.mois-du-daron\.invalid$/u),
        name: 'Papa Poule',
        username: 'Papa Poule',
        password: 'tournevis',
        goalPoints: 300,
      },
      headers: HEADERS,
      returnHeaders: true,
    });
    const [first, second] = api.signUpEmail.mock.calls;
    expect(first).not.toEqual(second);
  });

  it('signs in with a pseudo and a password, and ends the session with its cookies', async () => {
    const adapter = await importAdapter();
    api.signInUsername.mockResolvedValue(answerWithCookie({ user: { id: 'member-1' } }));
    api.signOut.mockResolvedValue(answerWithCookie({ success: true }));
    expect(
      await adapter.signInWithPseudo({ pseudo: 'papa poule', password: 'tournevis' }, HEADERS),
    ).toEqual({ memberId: 'member-1', cookies: [SET_COOKIE] });
    expect(api.signInUsername).toHaveBeenCalledWith({
      body: { username: 'papa poule', password: 'tournevis', rememberMe: true },
      headers: HEADERS,
      returnHeaders: true,
    });
    expect(await adapter.endSession(HEADERS)).toEqual([SET_COOKIE]);
    expect(api.signOut).toHaveBeenCalledWith({ headers: HEADERS, returnHeaders: true });
  });

  it('hands an OAuth request to the same instance, that signs members in', async () => {
    const adapter = await importAdapter();
    const request = new Request(`${ISSUER}/oauth/authorize`);
    const response = await adapter.answerOAuthRequest(request);
    expect(await response.text()).toBe('answered');
    expect(oauthRequests).toEqual([[{ api }, request]]);
    expect(builds).toHaveLength(1);
  });

  it('decides a consent as the signed-in member, and asks for the address as JSON', async () => {
    const adapter = await importAdapter();
    const url = 'https://assistant.example/callback?code=c';
    api.oauth2Consent.mockResolvedValue({ url });
    const consent = { isAccepted: true, oauthQuery: 'client_id=a&sig=s' };
    expect(await adapter.decideAssistantConsent(consent, HEADERS)).toBe(url);
    expect(api.oauth2Consent).toHaveBeenCalledWith({
      body: { accept: true, oauth_query: 'client_id=a&sig=s' },
      headers: new Headers({
        cookie: 'mois_du_daron_session=t.s',
        accept: 'application/json',
      }),
    });
    expect(HEADERS.has('accept')).toBe(false);
  });

  it('hashes a new password the way a sign-in checks it', async () => {
    const adapter = await importAdapter();
    const hash = await adapter.hashNewPassword('tournevis');
    expect(hash).not.toContain('tournevis');
    expect(await verifyPassword({ hash, password: 'tournevis' })).toBe(true);
  });
});
