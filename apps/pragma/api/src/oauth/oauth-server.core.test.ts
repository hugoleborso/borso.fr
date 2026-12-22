/**
 * @vitest-environment node
 */

import { describe, expect, it } from 'vitest';
import { hashTokenHex } from '../helpers/crypto/token-hash.utils';
import { AUTHORIZATION_CODE_LIFETIME_MS, buildOAuthServerOptions } from './oauth-server.core';

const ONE_HOUR_SECONDS = 3600;
const NINETY_DAYS_SECONDS = 90 * 24 * 60 * 60;
const TWO_SECONDS = 2;
const ONE_MINUTE_SECONDS = 60;

function buildPragmaOAuthServerOptions(): ReturnType<typeof buildOAuthServerOptions> {
  return buildOAuthServerOptions({
    scopes: ['pragma'],
    consentPage: 'https://pragma.example/oauth/consent',
    accessTokenLifetimeSeconds: ONE_HOUR_SECONDS,
    refreshTokenLifetimeSeconds: NINETY_DAYS_SECONDS,
    refreshReuseIntervalSeconds: TWO_SECONDS,
  });
}

// @FollowsBlueprint test-pure-unit
describe('buildOAuthServerOptions', () => {
  it('adds offline_access to the app scopes, so every grant carries a refresh token', () => {
    const options = buildPragmaOAuthServerOptions();
    expect(options.scopes).toEqual(['pragma', 'offline_access']);
    expect(options.clientRegistrationDefaultScopes).toEqual(['pragma', 'offline_access']);
  });

  it('stores tokens as sha256 hex and keeps them opaque, as the copied grants are', () => {
    const options = buildPragmaOAuthServerOptions();
    expect(options.disableJwtPlugin).toBe(true);
    expect(options.storeTokens).toEqual({ hash: hashTokenHex });
  });

  it('sends a signed-out connector to the consent page, which is also the sign-in page', () => {
    const options = buildPragmaOAuthServerOptions();
    expect(options.loginPage).toBe('https://pragma.example/oauth/consent');
    expect(options.consentPage).toBe('https://pragma.example/oauth/consent');
  });

  it('lets any client reach any enabled resource, as copied grants carry no client link', () => {
    expect(buildPragmaOAuthServerOptions().enforcePerClientResources).toBe(false);
  });

  it('lets a connector register itself and keeps the token lifetimes the app had', () => {
    const options = buildPragmaOAuthServerOptions();
    expect(options.allowDynamicClientRegistration).toBe(true);
    expect(options.allowUnauthenticatedClientRegistration).toBe(true);
    expect(options.accessTokenExpiresIn).toBe(ONE_HOUR_SECONDS);
    expect(options.refreshTokenExpiresIn).toBe(NINETY_DAYS_SECONDS);
  });

  it('lets an authorization code live one minute, as both servers before Better Auth did', () => {
    expect(buildPragmaOAuthServerOptions().codeExpiresIn).toBe(ONE_MINUTE_SECONDS);
    expect(AUTHORIZATION_CODE_LIFETIME_MS).toBe(ONE_MINUTE_SECONDS * 1000);
  });

  it('answers a rotated refresh token again within the interval the app sets', () => {
    expect(buildPragmaOAuthServerOptions().refreshTokenReuseInterval).toBe(TWO_SECONDS);
  });
});
