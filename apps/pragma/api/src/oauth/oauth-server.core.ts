import type { OAuthOptions, Scope } from '@better-auth/oauth-provider';
import { hashTokenHex } from '@borso/shared/crypto/token-hash';
import { OFFLINE_ACCESS_SCOPE } from '@borso/shared/oauth/oauth-path-alias';

const AUTHORIZATION_CODE_LIFETIME_SECONDS = 60;
const MILLISECONDS_PER_SECOND = 1000;

export const AUTHORIZATION_CODE_LIFETIME_MS =
  AUTHORIZATION_CODE_LIFETIME_SECONDS * MILLISECONDS_PER_SECOND;

export interface OAuthServerSettings {
  readonly scopes: readonly string[];
  readonly consentPage: string;
  readonly accessTokenLifetimeSeconds: number;
  readonly refreshTokenLifetimeSeconds: number;
  readonly refreshReuseIntervalSeconds: number;
}

// @FollowsBlueprint core-decision
export function buildOAuthServerOptions(settings: OAuthServerSettings): OAuthOptions<Scope[]> {
  const scopes: Scope[] = [...settings.scopes, OFFLINE_ACCESS_SCOPE];
  return {
    disableJwtPlugin: true,
    storeTokens: { hash: hashTokenHex },
    allowDynamicClientRegistration: true,
    allowUnauthenticatedClientRegistration: true,
    enforcePerClientResources: false,
    loginPage: settings.consentPage,
    consentPage: settings.consentPage,
    scopes,
    clientRegistrationDefaultScopes: scopes,
    accessTokenExpiresIn: settings.accessTokenLifetimeSeconds,
    refreshTokenExpiresIn: settings.refreshTokenLifetimeSeconds,
    refreshTokenReuseInterval: settings.refreshReuseIntervalSeconds,
    codeExpiresIn: AUTHORIZATION_CODE_LIFETIME_SECONDS,
  };
}
