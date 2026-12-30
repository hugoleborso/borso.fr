import type { OAuthOptions, Scope } from '@better-auth/oauth-provider';
import { hashTokenHex } from '@borso/shared/crypto/token-hash';
import { OFFLINE_ACCESS_SCOPE } from '@borso/shared/oauth/oauth-path-alias';
import { ASSISTANT_SCOPE } from './oauth.core';

const MILLISECONDS_PER_SECOND = 1_000;
const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_DAY = 86_400;
const SIGN_UP_ON_THE_CONSENT_PAGE_MINUTES = 10;
const CONSENT_REQUEST_AND_CODE_LIFETIME_SECONDS =
  SIGN_UP_ON_THE_CONSENT_PAGE_MINUTES * SECONDS_PER_MINUTE;
const ACCESS_TOKEN_LIFETIME_SECONDS = 3_600;
const REFRESH_TOKEN_LIFETIME_DAYS = 90;
const REUSE_SECONDS_COVERING_PARALLEL_REFRESHES_OF_ONE_ASSISTANT = 2;

export const AUTHORIZATION_CODE_LIFETIME_MS =
  CONSENT_REQUEST_AND_CODE_LIFETIME_SECONDS * MILLISECONDS_PER_SECOND;

// @FollowsBlueprint core-decision
export function buildOAuthServerOptions(consentPage: string): OAuthOptions<Scope[]> {
  const scopes: Scope[] = [ASSISTANT_SCOPE, OFFLINE_ACCESS_SCOPE];
  return {
    disableJwtPlugin: true,
    storeTokens: { hash: hashTokenHex },
    allowDynamicClientRegistration: true,
    allowUnauthenticatedClientRegistration: true,
    enforcePerClientResources: false,
    loginPage: consentPage,
    consentPage,
    scopes,
    clientRegistrationDefaultScopes: scopes,
    accessTokenExpiresIn: ACCESS_TOKEN_LIFETIME_SECONDS,
    refreshTokenExpiresIn: REFRESH_TOKEN_LIFETIME_DAYS * SECONDS_PER_DAY,
    refreshTokenReuseInterval: REUSE_SECONDS_COVERING_PARALLEL_REFRESHES_OF_ONE_ASSISTANT,
    codeExpiresIn: CONSENT_REQUEST_AND_CODE_LIFETIME_SECONDS,
  };
}
