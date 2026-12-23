/**
 * @vitest-environment node
 */

import { DrizzleQueryError } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import {
  type AccountEmail,
  type AccountHandlingSettings,
  type AfterPasskeyVerification,
  buildAnonymousOptions,
  linkAnonymousUser,
  buildBetterAuthOptions,
  buildPasskeyOptions,
  buildUsernameOptions,
  type PasswordHashing,
  type ResolvePasskeyUser,
} from './account-handling.core';

const THIRTY_DAYS_SECONDS = 30 * 24 * 60 * 60;
const PASSWORD_MIN_LENGTH = 12;
const PASSWORD_MAX_LENGTH = 256;
const USERNAME_MIN_LENGTH = 3;
const USERNAME_MAX_LENGTH = 32;

const passwordHashing: PasswordHashing = {
  hash: async (password) => await Promise.resolve(`hashed:${password}`),
  verify: async ({ hash, password }) => await Promise.resolve(hash === `hashed:${password}`),
  minLength: PASSWORD_MIN_LENGTH,
  maxLength: PASSWORD_MAX_LENGTH,
};

const pragmaSettings: AccountHandlingSettings<[], { mustChoosePassword: { type: 'boolean' } }> = {
  appName: 'Pragma',
  baseUrl: 'https://pragma.example',
  trustedOrigins: ['https://pragma.example'],
  emailField: 'login',
  session: {
    cookieName: 'pragma_session',
    lifetimeSeconds: THIRTY_DAYS_SECONDS,
    sameSite: 'strict',
    secure: true,
  },
  passwordHashing,
  recordFailure: () => undefined,
  socialProviders: { google: { clientId: 'google-client' } },
  userAdditionalFields: { mustChoosePassword: { type: 'boolean' } },
  plugins: [],
};

const resolveUser: ResolvePasskeyUser = () => ({ id: 'owner', name: 'owner' });
const afterVerification: AfterPasskeyVerification = () => undefined;

function isValidUsername(username: string): boolean {
  return username.includes('-');
}

const assembly = {
  secret: 'claimed-secret',
  database: undefined,
  generateId: () => 'fixed-id',
  printWarning: () => undefined,
};

// @FollowsBlueprint test-pure-unit
describe('buildBetterAuthOptions', () => {
  it('serves Better Auth from the root, so the issuer stays the bare origin', () => {
    const options = buildBetterAuthOptions(pragmaSettings, assembly);
    expect(options.basePath).toBe('/');
    expect(options.baseURL).toBe('https://pragma.example');
    expect(options.appName).toBe('Pragma');
    expect(options.secret).toBe('claimed-secret');
    expect(options.trustedOrigins).toEqual(['https://pragma.example']);
  });

  it('keeps the app cookie name, its attributes and its lifetime, with no rolling extension', () => {
    const options = buildBetterAuthOptions(pragmaSettings, assembly);
    expect(options.advanced?.cookies).toEqual({ session_token: { name: 'pragma_session' } });
    expect(options.advanced?.useSecureCookies).toBe(false);
    expect(options.advanced?.defaultCookieAttributes).toEqual({ sameSite: 'strict', secure: true });
    expect(options.session).toEqual({
      expiresIn: THIRTY_DAYS_SECONDS,
      freshAge: 0,
      disableSessionRefresh: true,
    });
  });

  it('closes every Better Auth path that could create, delete or link a member behind an app rule', () => {
    const options = buildBetterAuthOptions(pragmaSettings, assembly);
    expect(options.emailAndPassword?.disableSignUp).toBe(true);
    expect(options.user.deleteUser).toEqual({ enabled: false });
    expect(options.account).toEqual({ accountLinking: { enabled: false } });
    expect(options.rateLimit).toEqual({ enabled: false });
  });

  it('reads the email Better Auth requires from the column the app names', () => {
    const options = buildBetterAuthOptions(pragmaSettings, assembly);
    expect(options.user.fields).toEqual({ email: 'login' });
    expect(options.user.additionalFields).toEqual({ mustChoosePassword: { type: 'boolean' } });
  });

  it('verifies and hashes passwords in the app format, within its length bounds', () => {
    const options = buildBetterAuthOptions(pragmaSettings, assembly);
    expect(options.emailAndPassword).toEqual({
      enabled: true,
      disableSignUp: true,
      minPasswordLength: PASSWORD_MIN_LENGTH,
      maxPasswordLength: PASSWORD_MAX_LENGTH,
      password: { hash: passwordHashing.hash, verify: passwordHashing.verify },
    });
  });

  it('sends no account e-mail unless the app gives a sender', () => {
    const options = buildBetterAuthOptions(pragmaSettings, assembly);
    expect(options.emailAndPassword?.sendResetPassword).toBeUndefined();
  });

  it('opens password sign-up only for an app that allows it', () => {
    const open = buildBetterAuthOptions(
      { ...pragmaSettings, allowsPasswordSignUp: true },
      assembly,
    );
    expect(open.emailAndPassword?.disableSignUp).toBe(false);
    const closed = buildBetterAuthOptions(
      { ...pragmaSettings, allowsPasswordSignUp: false },
      assembly,
    );
    expect(closed.emailAndPassword?.disableSignUp).toBe(true);
  });

  it('hands the reset e-mail to the sender the app gives, and asks nobody to verify an address', async () => {
    const sent: AccountEmail[] = [];
    const options = buildBetterAuthOptions(
      {
        ...pragmaSettings,
        sendAccountEmail: async (email) => {
          sent.push(email);
          await Promise.resolve();
        },
      },
      assembly,
    );
    await options.emailAndPassword?.sendResetPassword?.({
      user: {
        id: 'u',
        email: 'ada@example.org',
        name: 'Ada',
        emailVerified: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      url: 'u',
      token: 'reset-token',
    });
    expect(sent).toEqual([
      { kind: 'password-reset', to: 'ada@example.org', name: 'Ada', token: 'reset-token' },
    ]);
    expect(options.emailAndPassword?.revokeSessionsOnPasswordReset).toBe(true);
    expect(options.emailVerification).toBeUndefined();
  });

  it('turns password sign-in off for an app with no password', () => {
    const { passwordHashing: _omitted, ...passkeyOnly } = pragmaSettings;
    expect(buildBetterAuthOptions(passkeyOnly, assembly).emailAndPassword).toEqual({
      enabled: false,
      disableSignUp: true,
    });
  });

  it('checks Google tokens for the client id the app gives, and offers no provider otherwise', () => {
    expect(buildBetterAuthOptions(pragmaSettings, assembly).socialProviders).toEqual({
      google: { clientId: 'google-client' },
    });
    const { socialProviders: _omitted, ...withoutGoogle } = pragmaSettings;
    expect(buildBetterAuthOptions(withoutGoogle, assembly).socialProviders).toEqual({});
    expect(
      buildBetterAuthOptions({ ...pragmaSettings, socialProviders: {} }, assembly).socialProviders,
    ).toEqual({});
  });

  it('names new rows with the generator it is given and hands the plugins through', () => {
    const options = buildBetterAuthOptions(pragmaSettings, assembly);
    expect(options.advanced?.database).toEqual({ generateId: assembly.generateId });
    expect(options.plugins).toBe(pragmaSettings.plugins);
    expect(options.database).toBeUndefined();
  });
});

describe('buildPasskeyOptions', () => {
  it('registers a passkey only for a signed-in member when registration rides on the session', () => {
    expect(
      buildPasskeyOptions({
        relyingPartyId: 'pragma.example',
        origins: ['https://pragma.example'],
        userVerification: 'preferred',
        registration: { kind: 'session' },
      }),
    ).toEqual({
      rpID: 'pragma.example',
      origin: ['https://pragma.example'],
      authenticatorSelection: { userVerification: 'preferred' },
      registration: { requireSession: true },
    });
  });

  it('lets the app resolve the user when an account is created with its first passkey', () => {
    expect(
      buildPasskeyOptions({
        relyingPartyId: 'talos.example',
        origins: ['https://talos.example', 'http://localhost:5180'],
        userVerification: 'required',
        registration: { kind: 'resolved', resolveUser, afterVerification },
      }),
    ).toEqual({
      rpID: 'talos.example',
      origin: ['https://talos.example', 'http://localhost:5180'],
      authenticatorSelection: { userVerification: 'required' },
      registration: { requireSession: false, resolveUser, afterVerification },
    });
  });
});

describe('buildAnonymousOptions', () => {
  it('gives anonymous users a placeholder e-mail on the domain the app names', () => {
    const options = buildAnonymousOptions({
      placeholderEmailDomain: 'guest.archipel.invalid',
      onLink: async () => await Promise.resolve(),
    });
    expect(options.emailDomainName).toBe('guest.archipel.invalid');
  });

  it('tells the app which anonymous user became which user when an account is linked', async () => {
    const links: unknown[] = [];
    const settings = {
      placeholderEmailDomain: 'guest.archipel.invalid',
      onLink: async (link: unknown) => {
        links.push(link);
        await Promise.resolve();
      },
    };
    expect(buildAnonymousOptions(settings).onLinkAccount).toBeTypeOf('function');
    await linkAnonymousUser(settings)({
      anonymousUser: { user: { id: 'anonymous-id' } },
      newUser: { user: { id: 'account-id' } },
    });
    expect(links).toEqual([{ anonymousUserId: 'anonymous-id', newUserId: 'account-id' }]);
  });
});

describe('buildUsernameOptions', () => {
  it('validates usernames with the app rule instead of the plugin default', () => {
    expect(
      buildUsernameOptions({
        isValidUsername,
        minLength: USERNAME_MIN_LENGTH,
        maxLength: USERNAME_MAX_LENGTH,
      }),
    ).toEqual({
      minUsernameLength: USERNAME_MIN_LENGTH,
      maxUsernameLength: USERNAME_MAX_LENGTH,
      usernameValidator: isValidUsername,
    });
  });
});

function buildReporting() {
  const recordFailure = vi.fn();
  const printWarning = vi.fn();
  const options = buildBetterAuthOptions(
    { ...pragmaSettings, recordFailure },
    { ...assembly, printWarning },
  );
  return { recordFailure, printWarning, options };
}

describe('what Better Auth logs and throws', () => {
  const REFUSED_INSERT = new DrizzleQueryError(
    'insert into "auth_user" ("email") values ($1)',
    ['ada@example.test'],
    Object.assign(new Error('refused ada@example.test'), { code: '23514' }),
  );
  const RECORDED_INSERT = {
    'account_handling.failure_types': ['Error'],
    'account_handling.failure_codes': ['23514'],
    'account_handling.failed_queries': [
      'Error code=23514, in: insert into "auth_user" ("email") values ($1)',
    ],
    'account_handling.failure_stacks': [expect.stringContaining('account-handling.core.test.ts')],
  };

  it.each([
    ['beside the message', ['Failed to create user', REFUSED_INSERT]],
    ['as the message', [REFUSED_INSERT]],
    ['inside the details', ['Failed to clean up', { anonymousUserId: 'a', error: REFUSED_INSERT }]],
  ])(
    'records a failure logged %s by its statement, code and frames, with no value',
    (_case, logged) => {
      const { recordFailure, printWarning, options } = buildReporting();

      Reflect.apply(Object(options.logger?.log), undefined, ['error', ...logged]);

      expect(recordFailure).toHaveBeenCalledExactlyOnceWith(RECORDED_INSERT);
      expect(JSON.stringify(recordFailure.mock.calls)).not.toContain('ada@example.test');
      expect(printWarning).not.toHaveBeenCalled();
    },
  );

  it.each([[null], [undefined], ['a word'], [{ provider: 'google' }], [{ error: 'a word' }]])(
    'records where an error was logged as texts, beside the detail %j, and none of the texts',
    (detail) => {
      const { recordFailure, printWarning, options } = buildReporting();

      options.logger?.log?.('error', 'Refused ada@example.test', detail);

      expect(recordFailure).toHaveBeenCalledExactlyOnceWith({
        'account_handling.failure_types': ['FailureLoggedAsText'],
        'account_handling.failure_codes': [],
        'account_handling.failed_queries': [],
        'account_handling.failure_stacks': [
          expect.stringContaining('account-handling.core.test.ts'),
        ],
      });
      expect(JSON.stringify(recordFailure.mock.calls)).not.toMatch(/ada@example|a word|google/u);
      expect(printWarning).not.toHaveBeenCalled();
    },
  );

  it('records the failure of a warning and prints its words alone', () => {
    const { recordFailure, printWarning, options } = buildReporting();

    options.logger?.log?.('warn', 'Could not update user info', REFUSED_INSERT);

    expect(recordFailure).toHaveBeenCalledExactlyOnceWith(RECORDED_INSERT);
    expect(printWarning).toHaveBeenCalledExactlyOnceWith('Could not update user info');
  });

  it('prints a warning logged as texts and records no failure', () => {
    const { recordFailure, printWarning, options } = buildReporting();

    options.logger?.log?.('warn', 'Invalid password', { login: 'ada' });

    expect(recordFailure).not.toHaveBeenCalled();
    expect(printWarning).toHaveBeenCalledExactlyOnceWith('Invalid password');
  });
});
