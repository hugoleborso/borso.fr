/**
 * @vitest-environment node
 */

import { pgTable, text } from 'drizzle-orm/pg-core';
import { describe, expect, it, vi } from 'vitest';
import {
  type AccountHandlingOptions,
  buildOAuthServerPlugin,
  buildAnonymousPlugin,
  buildPasskeyPlugin,
  buildUsernamePlugin,
  createAccountHandling,
  type OAuthServerPlugin,
  type PasskeyPlugin,
  type UsernamePlugin,
} from './account-handling.adapter';
import { authUserBaseColumns, sharedAccountHandlingTables } from './account-handling.schema';
import { recordingPostgres } from './recording-postgres.fixture';

const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u;
const USERNAME_MIN_LENGTH = 3;
const USERNAME_MAX_LENGTH = 32;
const ONE_HOUR_SECONDS = 3600;
const NINETY_DAYS_SECONDS = 90 * 24 * 60 * 60;

const authUserTable = pgTable('auth_user', {
  ...authUserBaseColumns(),
  login: text('login').notNull().unique(),
  username: text('username').unique(),
  displayUsername: text('display_username'),
});

function isLowercase(username: string): boolean {
  return username === username.toLowerCase();
}

function buildPragmaShapedOptions(
  database = recordingPostgres([]).database,
): AccountHandlingOptions<[UsernamePlugin, PasskeyPlugin, OAuthServerPlugin]> {
  return {
    appName: 'Pragma',
    baseUrl: 'https://pragma.example',
    trustedOrigins: ['https://pragma.example'],
    database,
    tables: { user: authUserTable, ...sharedAccountHandlingTables },
    emailField: 'login',
    session: {
      cookieName: 'pragma_session',
      lifetimeSeconds: THIRTY_DAYS_SECONDS,
      sameSite: 'strict',
      secure: true,
    },
    plugins: [
      buildUsernamePlugin({
        isValidUsername: isLowercase,
        minLength: USERNAME_MIN_LENGTH,
        maxLength: USERNAME_MAX_LENGTH,
      }),
      buildPasskeyPlugin({
        relyingPartyId: 'pragma.example',
        origins: ['https://pragma.example'],
        userVerification: 'preferred',
        registration: { kind: 'session' },
      }),
      buildOAuthServerPlugin({
        scopes: ['pragma'],
        consentPage: 'https://pragma.example/oauth/consent',
        accessTokenLifetimeSeconds: ONE_HOUR_SECONDS,
        refreshTokenLifetimeSeconds: NINETY_DAYS_SECONDS,
        refreshReuseIntervalSeconds: 2,
      }),
    ],
  };
}

// @FollowsBlueprint test-node-adapter
describe('createAccountHandling', () => {
  it('builds one Better Auth instance per app, signed with the claimed secret', async () => {
    const readSigningSecret = vi.fn(async () => await Promise.resolve('claimed-secret'));
    const getAccountHandling = createAccountHandling(buildPragmaShapedOptions(), readSigningSecret);
    const [first, second] = await Promise.all([getAccountHandling(), getAccountHandling()]);
    expect(first).toBe(second);
    expect(await getAccountHandling()).toBe(first);
    expect(readSigningSecret).toHaveBeenCalledTimes(1);
    expect(first.options.secret).toBe('claimed-secret');
    expect(first.options.basePath).toBe('/');
    expect(typeof first.api.signInUsername).toBe('function');
    expect(typeof first.api.generatePasskeyAuthenticationOptions).toBe('function');
  });

  it('names new rows with a random uuid, which the apps passkey id schemas accept', async () => {
    const getAccountHandling = createAccountHandling(
      buildPragmaShapedOptions(),
      async () => await Promise.resolve('claimed-secret'),
    );
    const generateId = (await getAccountHandling()).options.advanced?.database?.generateId;
    expect(typeof generateId === 'function' && generateId({ model: 'passkey' })).toMatch(UUID);
  });

  it('claims the secret again on the next call after a failed claim', async () => {
    const readSigningSecret = vi
      .fn<() => Promise<string>>()
      .mockRejectedValueOnce(new Error('database asleep'))
      .mockResolvedValueOnce('claimed-secret');
    const getAccountHandling = createAccountHandling(buildPragmaShapedOptions(), readSigningSecret);
    await expect(getAccountHandling()).rejects.toThrow('database asleep');
    expect((await getAccountHandling()).options.secret).toBe('claimed-secret');
    expect(readSigningSecret).toHaveBeenCalledTimes(2);
  });

  it('claims the secret from auth_signing_secret when no reader is given', async () => {
    const recording = recordingPostgres([[['stored-secret']]]);
    const getAccountHandling = createAccountHandling(buildPragmaShapedOptions(recording.database));
    expect((await getAccountHandling()).options.secret).toBe('stored-secret');
    expect(recording.statements[0]?.query).toContain('insert into "auth_signing_secret"');
  });
});

describe('the database Better Auth writes through', () => {
  it('reaches the auth_ tables and hands JSON fields to jsonText as values, never as strings', async () => {
    const recording = recordingPostgres([]);
    const getAccountHandling = createAccountHandling(
      buildPragmaShapedOptions(recording.database),
      async () => await Promise.resolve('claimed-secret'),
    );
    await (
      await getAccountHandling()
    ).handler(
      new Request('https://pragma.example/oauth2/register', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          redirect_uris: ['https://claude.ai/api/mcp/auth_callback'],
          token_endpoint_auth_method: 'none',
          scope: 'pragma offline_access',
        }),
      }),
    );
    const clientInsert = recording.statements.find((statement) =>
      statement.query.startsWith('insert into "auth_oauth_client"'),
    );
    expect(clientInsert?.params).toContain('["https://claude.ai/api/mcp/auth_callback"]');
  });
});

describe('the plugin builders', () => {
  it('build the username, passkey and OAuth server plugins Better Auth expects', () => {
    const [usernamePlugin, passkeyPlugin, oauthServerPlugin] = buildPragmaShapedOptions().plugins;
    expect(usernamePlugin.id).toBe('username');
    expect(passkeyPlugin.id).toBe('passkey');
    expect(passkeyPlugin.options?.rpID).toBe('pragma.example');
    expect(oauthServerPlugin.id).toBe('oauth-provider');
    expect(oauthServerPlugin.options.scopes).toEqual(['pragma', 'offline_access']);
  });

  it('builds the anonymous plugin with the placeholder domain the app names', () => {
    const anonymousPlugin = buildAnonymousPlugin({
      placeholderEmailDomain: 'guest.archipel.invalid',
      onLink: async () => await Promise.resolve(),
    });
    expect(anonymousPlugin.id).toBe('anonymous');
    expect(anonymousPlugin.options?.emailDomainName).toBe('guest.archipel.invalid');
  });
});
