import {
  authPasskeyTable,
  authSessionTable,
  authVerificationTable,
} from '@borso/shared/account-handling/account-handling-schema';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { getDatabase } from '../database/client';
import {
  buildTestContext,
  joinCookies,
  readCookieHeader,
  requestJson,
  signIn,
  TEST_SECRETS,
  useTestSecrets,
} from '../../../test/app-utils';
import { truncateAllTables } from '../../../test/database-utils';
import { insertLegacyPasskey, runAccountCopy } from '../../../test/legacy-account-utils';
import {
  createSoftwareAuthenticator,
  type KeyAlgorithm,
} from '@borso/shared/account-handling/software-authenticator.test-utils';
import { buildSessionCookieHeader } from './session-token.utils';

const ORIGIN = 'http://localhost:5180';
const BOOTSTRAP_CODE = TEST_SECRETS['bootstrap-code'] ?? '';
const SESSION_COOKIE = /talos_session=([^;]*)/;
const COPIED_ES256_KEY_BYTES = 77;

type App = ReturnType<typeof buildTestContext>['app'];

interface ChallengeOptions {
  readonly challenge: string;
}

function readSessionCookie(response: Response): string {
  const header = response.headers.getSetCookie().join('\n');
  const value = SESSION_COOKIE.exec(header)?.[1] ?? '';
  return `talos_session=${value}`;
}

async function readChallenge(response: Response): Promise<string> {
  const options: ChallengeOptions = await response.json();
  return options.challenge;
}

beforeAll(() => {
  vi.stubEnv('TALOS_RP_ID', 'localhost');
});

afterAll(() => {
  vi.unstubAllEnvs();
});

beforeEach(async () => {
  await truncateAllTables();
});

async function startRegistration(app: App, body: object, cookie = '') {
  const options = await requestJson(app, '/api/auth/registration/options', {
    method: 'POST',
    body,
    cookie,
  });
  return {
    challenge: await readChallenge(options),
    cookie: joinCookies(cookie, readCookieHeader(options)),
  };
}

async function registerFirstPasskey(app = buildTestContext().app) {
  const authenticator = createSoftwareAuthenticator('localhost');
  const started = await startRegistration(app, { code: BOOTSTRAP_CODE });
  const verification = await requestJson(app, '/api/auth/registration/verification', {
    method: 'POST',
    body: { response: authenticator.register(started.challenge, ORIGIN) },
    cookie: started.cookie,
  });
  return { app, authenticator, verification };
}

async function startSignIn(app: App) {
  const options = await requestJson(app, '/api/auth/login/options', { method: 'POST' });
  return { challenge: await readChallenge(options), cookie: readCookieHeader(options) };
}

async function signInWith(app: App, authenticator: ReturnType<typeof createSoftwareAuthenticator>) {
  const started = await startSignIn(app);
  return await requestJson(app, '/api/auth/login/verification', {
    method: 'POST',
    body: { response: authenticator.authenticate(started.challenge, ORIGIN) },
    cookie: started.cookie,
  });
}

// @FollowsBlueprint test-back-e2e
describe('the session route', () => {
  it('tells a stranger nobody is signed in and no passkey exists yet', async () => {
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/session');
    expect(await response.json()).toEqual({ signedIn: false, registered: false });
  });
});

describe('registering the first passkey', () => {
  it('refuses registration options without the bootstrap code', async () => {
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/auth/registration/options', {
      method: 'POST',
      body: {},
    });
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'Code de démarrage invalide.' });
  });

  it('refuses a wrong bootstrap code', async () => {
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/auth/registration/options', {
      method: 'POST',
      body: { code: 'mauvais' },
    });
    expect(response.status).toBe(401);
  });

  it('answers 503 while no bootstrap code is configured', async () => {
    const { app } = buildTestContext();
    useTestSecrets({ 'bootstrap-code': undefined });
    const response = await requestJson(app, '/api/auth/registration/options', {
      method: 'POST',
      body: { code: 'x' },
    });
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "Talos n'est pas encore configuré." });
  });

  it('stops a script guessing the code after ten attempts, whatever X-Forwarded-For it forges', async () => {
    const { app } = buildTestContext();
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 11; attempt += 1) {
      const response = await requestJson(app, '/api/auth/registration/options', {
        method: 'POST',
        body: { code: 'mauvais' },
        clientAddress: '203.0.113.9',
        headers: { 'x-forwarded-for': `10.0.0.${attempt}` },
      });
      statuses.push(response.status);
    }
    expect(statuses.slice(0, 10).every((status) => status === 401)).toBe(true);
    expect(statuses[10]).toBe(429);
  });

  it('counts concurrent guesses one by one rather than once', async () => {
    const { app } = buildTestContext();
    const statuses = await Promise.all(
      Array.from({ length: 14 }, async () => {
        const response = await requestJson(app, '/api/auth/registration/options', {
          method: 'POST',
          body: { code: 'mauvais' },
          clientAddress: '203.0.113.10',
        });
        return response.status;
      }),
    );
    expect(statuses.filter((status) => status === 429).length).toBe(4);
  });

  it('asks the authenticator for a discoverable passkey named for the owner', async () => {
    const { app } = buildTestContext();
    const options = await requestJson(app, '/api/auth/registration/options', {
      method: 'POST',
      body: { code: BOOTSTRAP_CODE },
    });
    expect(await options.json()).toMatchObject({
      rp: { id: 'localhost', name: 'Talos' },
      user: { name: 'owner', displayName: 'Propriétaire' },
      authenticatorSelection: { residentKey: 'required', userVerification: 'preferred' },
    });
  });

  it('registers a passkey with the code and signs the owner in with a strict cookie', async () => {
    const { app, verification } = await registerFirstPasskey();
    expect(verification.status).toBe(200);
    expect(await verification.json()).toEqual({ ok: true });
    const setCookie =
      verification.headers.getSetCookie().find((cookie) => cookie.startsWith('talos_session=')) ??
      '';
    expect(setCookie).toMatch(/HttpOnly/);
    expect(setCookie).toMatch(/SameSite=Strict/);
    expect(setCookie).toMatch(/Max-Age=2592000/);
    const status = await requestJson(app, '/api/session', {
      cookie: readSessionCookie(verification),
    });
    expect(await status.json()).toEqual({ signedIn: true, registered: true });
    const [stored] = await getDatabase().select().from(authPasskeyTable);
    expect(stored).toMatchObject({ userId: 'owner', transports: 'internal' });
  });

  it('refuses a registration answering an unknown challenge', async () => {
    const { app } = buildTestContext();
    const authenticator = createSoftwareAuthenticator('localhost');
    const response = await requestJson(app, '/api/auth/registration/verification', {
      method: 'POST',
      body: { response: authenticator.register('inconnu', ORIGIN) },
    });
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "La passkey n'a pas été reconnue." });
  });

  it('refuses a registration signed for another origin', async () => {
    const { app } = buildTestContext();
    const authenticator = createSoftwareAuthenticator('localhost');
    const started = await startRegistration(app, { code: BOOTSTRAP_CODE });
    const response = await requestJson(app, '/api/auth/registration/verification', {
      method: 'POST',
      body: { response: authenticator.register(started.challenge, 'https://ailleurs.fr') },
      cookie: started.cookie,
    });
    expect(response.status).toBe(401);
  });

  it('refuses a registration answering a challenge past its expiry', async () => {
    const { app } = buildTestContext();
    const authenticator = createSoftwareAuthenticator('localhost');
    const started = await startRegistration(app, { code: BOOTSTRAP_CODE });
    await getDatabase()
      .update(authVerificationTable)
      .set({ expiresAt: new Date(Date.now() - 1000) });
    const response = await requestJson(app, '/api/auth/registration/verification', {
      method: 'POST',
      body: { response: authenticator.register(started.challenge, ORIGIN) },
      cookie: started.cookie,
    });
    expect(response.status).toBe(401);
  });

  it('refuses a body that is not a browser response', async () => {
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/auth/registration/verification', {
      method: 'POST',
      body: { response: 'pas une réponse' },
    });
    expect(response.status).toBe(401);
  });
});

describe('once a passkey exists', () => {
  it('closes registration to anyone not signed in', async () => {
    const { app } = await registerFirstPasskey();
    const response = await requestJson(app, '/api/auth/registration/options', {
      method: 'POST',
      body: { code: BOOTSTRAP_CODE },
    });
    expect(response.status).toBe(403);
  });

  it('lets a signed-in session add a second passkey without the code', async () => {
    const { app, verification } = await registerFirstPasskey();
    const second = createSoftwareAuthenticator('localhost');
    const started = await startRegistration(app, {}, readSessionCookie(verification));
    const response = await requestJson(app, '/api/auth/registration/verification', {
      method: 'POST',
      body: { response: second.register(started.challenge, ORIGIN) },
      cookie: started.cookie,
    });
    expect(response.status).toBe(200);
    expect(await getDatabase().select().from(authPasskeyTable)).toHaveLength(2);
  });

  it('refuses to finish a registration started before the first passkey existed, without a session', async () => {
    const { app } = buildTestContext();
    const late = createSoftwareAuthenticator('localhost');
    const started = await startRegistration(app, { code: BOOTSTRAP_CODE });
    await registerFirstPasskey(app);
    const response = await requestJson(app, '/api/auth/registration/verification', {
      method: 'POST',
      body: { response: late.register(started.challenge, ORIGIN) },
      cookie: started.cookie,
    });
    expect(response.status).toBe(403);
  });
});

describe('signing in with a passkey', () => {
  it('signs in with a registered passkey and records its counter', async () => {
    const { app, authenticator } = await registerFirstPasskey();
    const response = await signInWith(app, authenticator);
    expect(response.status).toBe(200);
    expect(readSessionCookie(response)).not.toBe('talos_session=');
    const [stored] = await getDatabase().select().from(authPasskeyTable);
    expect(stored?.counter).toBe(1);
  });

  it.each<KeyAlgorithm>(['ES256', 'RS256'])(
    'signs in with a %s passkey registered before the switch, and its counter rises',
    async (algorithm) => {
      const { app } = buildTestContext();
      const authenticator = createSoftwareAuthenticator('localhost', algorithm);
      await insertLegacyPasskey(authenticator);
      await runAccountCopy();

      const response = await signInWith(app, authenticator);

      expect(response.status).toBe(200);
      const status = await requestJson(app, '/api/session', {
        cookie: readSessionCookie(response),
      });
      expect(await status.json()).toEqual({ signedIn: true, registered: true });
      const [stored] = await getDatabase().select().from(authPasskeyTable);
      expect(stored).toMatchObject({
        userId: 'owner',
        counter: 1,
        transports: 'internal,hybrid',
        aaguid: null,
      });
      expect(stored?.publicKey).not.toContain('\n');
    },
  );

  it('copies a key longer than one base64 line of Postgres without breaking it', () => {
    expect(createSoftwareAuthenticator('localhost').cosePublicKey).toHaveLength(
      COPIED_ES256_KEY_BYTES,
    );
  });

  it('copies the passkeys again without a duplicate when the copy runs twice', async () => {
    await insertLegacyPasskey(createSoftwareAuthenticator('localhost'));
    await runAccountCopy();
    await runAccountCopy();
    expect(await getDatabase().select().from(authPasskeyTable)).toHaveLength(1);
  });

  it('records a refused passkey copied before the switch in the wide event', async () => {
    const { app } = buildTestContext();
    const owner = createSoftwareAuthenticator('localhost');
    await insertLegacyPasskey(owner);
    await runAccountCopy();
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const started = await startSignIn(app);

    const response = await requestJson(app, '/api/auth/login/verification', {
      method: 'POST',
      body: { response: owner.authenticate(started.challenge, 'https://ailleurs.fr') },
      cookie: started.cookie,
    });

    expect(response.status).toBe(401);
    const events = write.mock.calls.map(([line]) => String(line));
    write.mockRestore();
    expect(events.some((line) => line.includes('"account.sign_in_failed":"passkey"'))).toBe(true);
    expect(events.some((line) => line.includes('"account.credential_copied":true'))).toBe(true);
  });

  it('refuses a passkey nobody registered', async () => {
    const { app } = await registerFirstPasskey();
    const response = await signInWith(app, createSoftwareAuthenticator('localhost'));
    expect(response.status).toBe(401);
  });

  it('refuses to reuse a challenge', async () => {
    const { app, authenticator } = await registerFirstPasskey();
    const started = await startSignIn(app);
    await requestJson(app, '/api/auth/login/verification', {
      method: 'POST',
      body: { response: authenticator.authenticate(started.challenge, ORIGIN) },
      cookie: started.cookie,
    });
    const replay = await requestJson(app, '/api/auth/login/verification', {
      method: 'POST',
      body: { response: authenticator.authenticate(started.challenge, ORIGIN) },
      cookie: started.cookie,
    });
    expect(replay.status).toBe(401);
  });

  it('refuses an assertion signed for another origin', async () => {
    const { app, authenticator } = await registerFirstPasskey();
    const started = await startSignIn(app);
    const response = await requestJson(app, '/api/auth/login/verification', {
      method: 'POST',
      body: { response: authenticator.authenticate(started.challenge, 'https://ailleurs.fr') },
      cookie: started.cookie,
    });
    expect(response.status).toBe(401);
  });

  it('refuses a registration challenge used to sign in', async () => {
    const { app, authenticator, verification } = await registerFirstPasskey();
    const started = await startRegistration(app, {}, readSessionCookie(verification));
    const response = await requestJson(app, '/api/auth/login/verification', {
      method: 'POST',
      body: { response: authenticator.authenticate(started.challenge, ORIGIN) },
      cookie: started.cookie,
    });
    expect(response.status).toBe(401);
  });

  it('refuses a response without a readable challenge', async () => {
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/auth/login/verification', {
      method: 'POST',
      body: { response: { id: 'x', rawId: 'x' } },
    });
    expect(response.status).toBe(401);
  });

  it('refuses a body that is not json', async () => {
    const { app } = buildTestContext();
    const response = await app.request('http://localhost/api/auth/login/verification', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: 'pas du json',
    });
    expect(response.status).toBe(400);
  });
});

async function addSecondPasskey(app: App, cookie: string) {
  const second = createSoftwareAuthenticator('localhost');
  const started = await startRegistration(app, {}, cookie);
  await requestJson(app, '/api/auth/registration/verification', {
    method: 'POST',
    body: { response: second.register(started.challenge, ORIGIN) },
    cookie: started.cookie,
  });
}

interface PasskeyList {
  readonly items: readonly { readonly id: string; readonly createdAt: string }[];
}

async function listPasskeyIds(app: App, cookie: string) {
  const response = await requestJson(app, '/api/auth/passkeys', { cookie });
  const list: PasskeyList = await response.json();
  return list.items.map((item) => item.id);
}

describe('managing passkeys from a session', () => {
  it('lists the registered passkeys, oldest first, with their creation date', async () => {
    const { app, verification } = await registerFirstPasskey();
    const cookie = readSessionCookie(verification);
    await addSecondPasskey(app, cookie);
    const response = await requestJson(app, '/api/auth/passkeys', { cookie });
    const list: PasskeyList = await response.json();
    expect(list.items).toHaveLength(2);
    expect(list.items[0]?.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(list.items.map((item) => item.createdAt)).toEqual(
      list.items.map((item) => item.createdAt).toSorted(),
    );
  });

  it('removes a passkey while another one remains', async () => {
    const { app, verification } = await registerFirstPasskey();
    const cookie = readSessionCookie(verification);
    await addSecondPasskey(app, cookie);
    const [first] = await listPasskeyIds(app, cookie);
    const response = await requestJson(app, `/api/auth/passkeys/${first ?? ''}`, {
      method: 'DELETE',
      cookie,
    });
    expect(await response.json()).toEqual({ ok: true });
    expect(await listPasskeyIds(app, cookie)).toHaveLength(1);
  });

  it('refuses to remove the last passkey', async () => {
    const { app, verification } = await registerFirstPasskey();
    const cookie = readSessionCookie(verification);
    const [only] = await listPasskeyIds(app, cookie);
    const response = await requestJson(app, `/api/auth/passkeys/${only ?? ''}`, {
      method: 'DELETE',
      cookie,
    });
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      error: 'Impossible de supprimer la dernière passkey : ajoutes-en une autre avant.',
    });
    expect(await getDatabase().select().from(authPasskeyTable)).toHaveLength(1);
  });

  it('keeps one passkey when the last two are removed at once', async () => {
    const { app, verification } = await registerFirstPasskey();
    const cookie = readSessionCookie(verification);
    await addSecondPasskey(app, cookie);
    const ids = await listPasskeyIds(app, cookie);
    const responses = await Promise.all(
      ids.map(
        async (id) =>
          await requestJson(app, `/api/auth/passkeys/${id}`, { method: 'DELETE', cookie }),
      ),
    );
    expect(
      responses.map((response) => response.status).toSorted((left, right) => left - right),
    ).toEqual([200, 409]);
    expect(await getDatabase().select().from(authPasskeyTable)).toHaveLength(1);
  });

  it('answers 404 for a passkey nobody registered', async () => {
    const { app, verification } = await registerFirstPasskey();
    const response = await requestJson(
      app,
      '/api/auth/passkeys/00000000-0000-4000-8000-000000000000',
      { method: 'DELETE', cookie: readSessionCookie(verification) },
    );
    expect(response.status).toBe(404);
  });

  it('refuses an identifier that is not a uuid', async () => {
    const { app, verification } = await registerFirstPasskey();
    const response = await requestJson(app, '/api/auth/passkeys/pas-un-uuid', {
      method: 'DELETE',
      cookie: readSessionCookie(verification),
    });
    expect(response.status).toBe(400);
  });

  it('refuses a visitor without a session', async () => {
    const { app } = await registerFirstPasskey();
    expect((await requestJson(app, '/api/auth/passkeys')).status).toBe(401);
  });
});

describe('signing out', () => {
  it('forgets the session and clears the cookie', async () => {
    const { app, verification } = await registerFirstPasskey();
    const cookie = readSessionCookie(verification);
    const response = await requestJson(app, '/api/auth/logout', { method: 'POST', cookie });
    expect(await response.json()).toEqual({ ok: true });
    expect(response.headers.getSetCookie().join('\n')).toMatch(/talos_session=;/);
    expect(await getDatabase().select().from(authSessionTable)).toHaveLength(0);
    const status = await requestJson(app, '/api/session', { cookie });
    expect(await status.json()).toEqual({ signedIn: false, registered: true });
  });

  it('answers ok when nobody was signed in', async () => {
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/auth/logout', { method: 'POST' });
    expect(response.status).toBe(200);
  });
});

describe('the session gate on content routes', () => {
  it('refuses a request without a session', async () => {
    const { app } = buildTestContext();
    const response = await requestJson(app, '/api/focus');
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'Connexion requise.' });
  });

  it('lets a signed-in owner through', async () => {
    const { app } = buildTestContext();
    expect((await requestJson(app, '/api/focus', { cookie: await signIn() })).status).not.toBe(401);
  });

  it('refuses a cookie signed with another key', async () => {
    const { app } = buildTestContext();
    const signedIn = await signIn();
    const [session] = await getDatabase().select().from(authSessionTable);
    const forged = buildSessionCookieHeader('talos_session', session?.token ?? '', 'une-autre-clé');
    expect(forged).not.toBe(signedIn);
    expect((await requestJson(app, '/api/focus', { cookie: forged })).status).toBe(401);
  });

  it('refuses a session whose row expired', async () => {
    const { app } = buildTestContext();
    const cookie = await signIn();
    await getDatabase()
      .update(authSessionTable)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(authSessionTable.userId, 'owner'));
    expect((await requestJson(app, '/api/focus', { cookie })).status).toBe(401);
  });

  it('reads a cookie written before the switch as signed out', async () => {
    const { app } = buildTestContext();
    const legacyPayload = Buffer.from(
      JSON.stringify({ sessionId: 'legacy', issuedAt: 1, expiresAt: Date.now() + 60_000 }),
    ).toString('base64url');
    const cookie = `talos_session=${legacyPayload}.c2lnbmF0dXJl`;
    expect((await requestJson(app, '/api/focus', { cookie })).status).toBe(401);
    const status = await requestJson(app, '/api/session', { cookie });
    expect(await status.json()).toEqual({ signedIn: false, registered: false });
  });
});
