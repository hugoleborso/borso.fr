/**
 * @vitest-environment node
 */

import { describe, expect, it } from 'vitest';
import { hashTokenHex } from '../helpers/crypto/token-hash.utils';
import { AUTHORIZATION_CODE_LIFETIME_MS, buildOAuthServerOptions } from './oauth-server.core';

const CONSENT_PAGE = 'https://mois-des-darons.example/';

// @FollowsBlueprint test-pure-unit
describe('buildOAuthServerOptions', () => {
  it('adds offline_access to the scope of the app, so every grant carries a refresh token', () => {
    const options = buildOAuthServerOptions(CONSENT_PAGE);
    expect(options.scopes).toEqual(['mois-des-darons', 'offline_access']);
    expect(options.clientRegistrationDefaultScopes).toEqual(['mois-des-darons', 'offline_access']);
  });

  it('keeps tokens opaque and stores only their hash, so deleting a row ends the access', () => {
    const options = buildOAuthServerOptions(CONSENT_PAGE);
    expect(options.disableJwtPlugin).toBe(true);
    expect(options.storeTokens).toEqual({ hash: hashTokenHex });
  });

  it('sends a signed-out member to the consent page, which is also where they sign in', () => {
    const options = buildOAuthServerOptions(CONSENT_PAGE);
    expect(options.loginPage).toBe(CONSENT_PAGE);
    expect(options.consentPage).toBe(CONSENT_PAGE);
  });

  it('lets an assistant register itself and name the resource without a link of its own', () => {
    const options = buildOAuthServerOptions(CONSENT_PAGE);
    expect(options.allowDynamicClientRegistration).toBe(true);
    expect(options.allowUnauthenticatedClientRegistration).toBe(true);
    expect(options.enforcePerClientResources).toBe(false);
  });

  it('gives an access token one hour and a refresh token ninety days', () => {
    const options = buildOAuthServerOptions(CONSENT_PAGE);
    expect(options.accessTokenExpiresIn).toBe(3_600);
    expect(options.refreshTokenExpiresIn).toBe(7_776_000);
  });

  it('leaves ten minutes to sign up on the consent page, and as long to spend the code', () => {
    const options = buildOAuthServerOptions(CONSENT_PAGE);
    expect(options.codeExpiresIn).toBe(600);
    expect(AUTHORIZATION_CODE_LIFETIME_MS).toBe(600_000);
  });

  it('answers a rotated refresh token again for two seconds', () => {
    const options = buildOAuthServerOptions(CONSENT_PAGE);
    expect(options.refreshTokenReuseInterval).toBe(2);
  });
});
