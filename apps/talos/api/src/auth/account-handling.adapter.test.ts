import { sharedAccountHandlingTables } from '@borso/shared/account-handling/account-handling-schema';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { addWideEventFields } from '@borso/shared/observability/wide-event';
import { authUserTable } from './auth.schema';

const SITE_ORIGIN = 'https://talos.borso.fr';
const DATABASE = { kind: 'database' };
const INSTANCE = { kind: 'better-auth' };

const readInstance = vi.fn(async () => await Promise.resolve(INSTANCE));
const createAccountHandling = vi.fn<(options: unknown) => typeof readInstance>(() => readInstance);
const buildPasskeyPlugin = vi.fn((settings: unknown) => ({ passkey: settings }));
const insertUserIfMissing = vi.fn(async () => {
  await Promise.resolve();
});

vi.mock('@borso/shared/account-handling/account-handling', () => ({
  buildPasskeyPlugin,
  createAccountHandling,
}));
vi.mock('./auth.repository', () => ({
  insertUserIfMissing,
  readAccountHandlingDatabase: () => DATABASE,
}));

const { getAccountHandling } = await import('./account-handling.adapter');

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
    vi.stubEnv('TALOS_RP_ID', 'talos.borso.fr');
    vi.stubEnv('STAGE', 'prod');
  });

  it('builds one talos instance on the site origin, with passkeys for the owner', async () => {
    expect(await getAccountHandling()).toBe(INSTANCE);

    expect(createAccountHandling).toHaveBeenCalledExactlyOnceWith({
      appName: 'Talos',
      baseUrl: SITE_ORIGIN,
      trustedOrigins: ['https://talos.borso.fr'],
      database: DATABASE,
      tables: { user: authUserTable, ...sharedAccountHandlingTables },
      emailField: 'login',
      recordFailure: addWideEventFields,
      session: {
        cookieName: 'talos_session',
        lifetimeSeconds: 2_592_000,
        sameSite: 'strict',
        secure: true,
      },
      plugins: [{ passkey: expect.anything() }],
    });
    expect(buildPasskeyPlugin).toHaveBeenCalledWith(
      expect.objectContaining({
        relyingPartyId: 'talos.borso.fr',
        origins: ['https://talos.borso.fr'],
        userVerification: 'preferred',
        registration: expect.objectContaining({ kind: 'resolved' }),
      }),
    );
  });

  it('keeps that one instance on later calls', async () => {
    expect(await getAccountHandling()).toBe(INSTANCE);
    expect(await getAccountHandling()).toBe(INSTANCE);

    expect(createAccountHandling).toHaveBeenCalledOnce();
  });

  it('registers every passkey to the owner, whose account it creates when missing', async () => {
    await getAccountHandling();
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
});
