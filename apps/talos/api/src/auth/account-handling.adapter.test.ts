import { sharedAccountHandlingTables } from '@borso/shared/account-handling/account-handling-schema';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { authUserTable } from './auth.schema';

const ISSUER = 'https://talos.borso.fr';
const DATABASE = { kind: 'database' };
const INSTANCE = { kind: 'better-auth' };

const readInstance = vi.fn(async () => await Promise.resolve(INSTANCE));
const createAccountHandling = vi.fn<(options: unknown) => typeof readInstance>(() => readInstance);
const buildPasskeyPlugin = vi.fn((settings: unknown) => ({ passkey: settings }));
const buildOAuthServerPlugin = vi.fn((settings: unknown) => ({ oauth: settings }));
const ensureOAuthResource = vi.fn(async () => {
  await Promise.resolve();
});
const insertUserIfMissing = vi.fn(async () => {
  await Promise.resolve();
});

vi.mock('@borso/shared/account-handling/account-handling', () => ({
  buildOAuthServerPlugin,
  buildPasskeyPlugin,
  createAccountHandling,
}));
vi.mock('@borso/shared/account-handling/oauth-resource', () => ({ ensureOAuthResource }));
vi.mock('./auth.repository', () => ({
  insertUserIfMissing,
  readAccountHandlingDatabase: () => DATABASE,
}));

const { ensureTalosOAuthResource, getAccountHandling } = await import('./account-handling.adapter');

interface ResolvedRegistration {
  readonly resolveUser: () => Promise<unknown>;
  readonly afterVerification: () => Promise<unknown>;
}

function readRegistration(): ResolvedRegistration {
  const [settings] = buildPasskeyPlugin.mock.calls[0] ?? [];
  const registration: unknown = Reflect.get(Object(settings), 'registration');
  return {
    resolveUser: Reflect.get(Object(registration), 'resolveUser'),
    afterVerification: Reflect.get(Object(registration), 'afterVerification'),
  };
}

// @FollowsBlueprint test-node-adapter
describe('account-handling.adapter', () => {
  beforeAll(() => {
    vi.stubEnv('OAUTH_ISSUER', ISSUER);
    vi.stubEnv('TALOS_RP_ID', 'talos.borso.fr');
    vi.stubEnv('STAGE', 'prod');
  });

  it('builds the talos instance once: passkeys for the owner and the assistant server', async () => {
    expect(await getAccountHandling()).toBe(INSTANCE);
    expect(await getAccountHandling()).toBe(INSTANCE);

    expect(createAccountHandling).toHaveBeenCalledExactlyOnceWith({
      appName: 'Talos',
      baseUrl: ISSUER,
      trustedOrigins: ['https://talos.borso.fr'],
      database: DATABASE,
      tables: { user: authUserTable, ...sharedAccountHandlingTables },
      emailField: 'login',
      session: {
        cookieName: 'talos_session',
        lifetimeSeconds: 2_592_000,
        sameSite: 'strict',
        secure: true,
      },
      plugins: [{ passkey: expect.anything() }, { oauth: expect.anything() }],
    });
    expect(buildPasskeyPlugin).toHaveBeenCalledWith(
      expect.objectContaining({
        relyingPartyId: 'talos.borso.fr',
        origins: ['https://talos.borso.fr'],
        userVerification: 'preferred',
        registration: expect.objectContaining({ kind: 'resolved' }),
      }),
    );
    expect(buildOAuthServerPlugin).toHaveBeenCalledWith({
      scopes: ['talos'],
      consentPage: 'https://talos.borso.fr/oauth/consent',
      accessTokenLifetimeSeconds: 3_600,
      refreshTokenLifetimeSeconds: 7_776_000,
      refreshReuseIntervalSeconds: 0,
    });
    expect(ensureOAuthResource).toHaveBeenCalledExactlyOnceWith(
      DATABASE,
      'https://talos.borso.fr/mcp',
      'talos',
    );
  });

  it('registers every passkey to the owner, whose account it creates when missing', async () => {
    const registration = readRegistration();

    expect(await registration.resolveUser()).toEqual({
      id: 'owner',
      name: 'owner',
      displayName: 'Propriétaire',
    });
    expect(await registration.afterVerification()).toEqual({ userId: 'owner' });
    expect(insertUserIfMissing).toHaveBeenCalledWith(
      { id: 'owner', name: 'owner', login: 'owner' },
      expect.any(Date),
    );
  });

  it('ensures the protected resource row on demand, for a database emptied since', async () => {
    ensureOAuthResource.mockClear();

    await ensureTalosOAuthResource();

    expect(ensureOAuthResource).toHaveBeenCalledExactlyOnceWith(
      DATABASE,
      'https://talos.borso.fr/mcp',
      'talos',
    );
  });

  it('inserts the protected resource again on the next call once a cold start failed to, without a second instance', async () => {
    vi.resetModules();
    const coldInstance = await import('./account-handling.adapter');
    createAccountHandling.mockClear();
    ensureOAuthResource.mockClear();
    ensureOAuthResource.mockRejectedValueOnce(new Error('resource insert lost'));

    await expect(coldInstance.getAccountHandling()).rejects.toThrow('resource insert lost');
    expect(await coldInstance.getAccountHandling()).toBe(INSTANCE);
    expect(await coldInstance.getAccountHandling()).toBe(INSTANCE);

    expect(ensureOAuthResource).toHaveBeenCalledTimes(2);
    expect(ensureOAuthResource).toHaveBeenLastCalledWith(
      DATABASE,
      'https://talos.borso.fr/mcp',
      'talos',
    );
    expect(createAccountHandling).toHaveBeenCalledOnce();
  });
});
