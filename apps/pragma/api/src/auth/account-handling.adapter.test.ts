import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type AccountHandlingEnvironment,
  buildAccountHandlingSettings,
  PROTECTED_RESOURCE_NAME,
  readAccountHandlingEnvironment,
  SESSION_COOKIE_NAME,
  SESSION_LIFETIME_MS,
  SESSION_LIFETIME_SECONDS,
  selectProtectedResourceIdentifier,
} from './account-handling.adapter';
import { hashPassword, isPasswordMatchingHash } from './password-hash.utils';

const ENVIRONMENT: AccountHandlingEnvironment = {
  relyingParty: { id: 'pragma-music.fr', name: 'pragma', origin: 'https://pragma-music.fr' },
  issuer: 'https://pragma-music.fr',
  consentOrigin: 'https://pragma-music.fr',
  isSecure: true,
};
const PREVIEW_ENVIRONMENT: AccountHandlingEnvironment = {
  relyingParty: {
    id: 'pragma-pr-1.preview.borso.fr',
    name: 'pragma',
    origin: 'https://pragma-pr-1.preview.borso.fr',
  },
  issuer: 'https://pragma-pr-1-api.preview.borso.fr',
  consentOrigin: 'https://pragma-pr-1.preview.borso.fr',
  isSecure: false,
};
const THIRTY_DAYS_IN_SECONDS = 2_592_000;

// @FollowsBlueprint test-pure-unit
describe('the settings pragma builds its Better Auth instance from', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('keeps the session cookie pragma always set: its name, thirty days, SameSite Strict', () => {
    const settings = buildAccountHandlingSettings(ENVIRONMENT);

    expect(settings.session).toEqual({
      cookieName: 'pragma_session',
      lifetimeSeconds: THIRTY_DAYS_IN_SECONDS,
      sameSite: 'strict',
      secure: true,
    });
    expect(SESSION_COOKIE_NAME).toBe('pragma_session');
    expect(SESSION_LIFETIME_SECONDS).toBe(THIRTY_DAYS_IN_SECONDS);
    expect(SESSION_LIFETIME_MS).toBe(THIRTY_DAYS_IN_SECONDS * 1_000);
    expect(buildAccountHandlingSettings(PREVIEW_ENVIRONMENT).session.secure).toBe(false);
  });

  it('answers as the issuer, trusts each origin once, and maps the email field onto login', () => {
    expect(buildAccountHandlingSettings(ENVIRONMENT)).toMatchObject({
      appName: 'pragma',
      baseUrl: 'https://pragma-music.fr',
      trustedOrigins: ['https://pragma-music.fr'],
      emailField: 'login',
    });
    expect(buildAccountHandlingSettings(PREVIEW_ENVIRONMENT).trustedOrigins).toEqual([
      'https://pragma-pr-1.preview.borso.fr',
      'https://pragma-pr-1-api.preview.borso.fr',
    ]);
  });

  it('hashes and verifies passwords with pragma argon2id, within the form limits', () => {
    expect(buildAccountHandlingSettings(ENVIRONMENT).passwordHashing).toEqual({
      hash: hashPassword,
      verify: isPasswordMatchingHash,
      minLength: 8,
      maxLength: 256,
    });
  });

  it('signs in by username, accepting the dash pragma usernames may hold', () => {
    const [usernamePlugin] = buildAccountHandlingSettings(ENVIRONMENT).plugins;

    expect(usernamePlugin.id).toBe('username');
    expect(usernamePlugin.options).toMatchObject({ minUsernameLength: 2, maxUsernameLength: 64 });
    expect(usernamePlugin.options?.usernameValidator?.('old-timer')).toBe(true);
    expect(usernamePlugin.options?.usernameValidator?.('-starts-with-a-dash')).toBe(false);
  });

  it('keeps the relying party and origin of every passkey, and adds one to a signed-in member', () => {
    const [, passkeyPlugin] = buildAccountHandlingSettings(ENVIRONMENT).plugins;

    expect(passkeyPlugin.options).toEqual({
      rpID: 'pragma-music.fr',
      origin: ['https://pragma-music.fr'],
      authenticatorSelection: { userVerification: 'preferred' },
      registration: { requireSession: true },
    });
  });

  it('serves the pragma scope, sends assistants to the site consent page, and keeps the token lifetimes', () => {
    const oauthPlugin = buildAccountHandlingSettings(ENVIRONMENT).plugins[2];

    expect(oauthPlugin.options).toMatchObject({
      scopes: ['pragma', 'offline_access'],
      consentPage: 'https://pragma-music.fr/oauth/consent',
      loginPage: 'https://pragma-music.fr/oauth/consent',
      accessTokenExpiresIn: 3_600,
      refreshTokenExpiresIn: 7_776_000,
      refreshTokenReuseInterval: 3,
    });
  });

  it('names the protected resource after the issuer', () => {
    expect(selectProtectedResourceIdentifier('https://pragma-music.fr')).toBe(
      'https://pragma-music.fr/mcp',
    );
    expect(PROTECTED_RESOURCE_NAME).toBe('pragma');
  });

  it('reads the relying party and the OAuth origins from the environment, secure outside dev', () => {
    vi.stubEnv('WEBAUTHN_RELYING_PARTY_ID', 'pragma-music.fr');
    vi.stubEnv('WEBAUTHN_ORIGIN', 'https://pragma-music.fr');
    vi.stubEnv('OAUTH_ISSUER', 'https://pragma-music.fr');
    vi.stubEnv('OAUTH_CONSENT_ORIGIN', 'https://pragma-music.fr');
    vi.stubEnv('STAGE', 'prod');

    expect(readAccountHandlingEnvironment()).toEqual(ENVIRONMENT);
    vi.stubEnv('STAGE', 'dev');
    expect(readAccountHandlingEnvironment().isSecure).toBe(false);
  });
});
