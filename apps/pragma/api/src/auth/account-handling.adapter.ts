import {
  type AccountHandling,
  buildPasskeyPlugin,
  buildUsernamePlugin,
  type PasskeyPlugin,
  type UsernamePlugin,
} from '@borso/shared/account-handling/account-handling';
import {
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
} from '@domain/input-limits.core';
import { buildOAuthServerPlugin, type OAuthServerPlugin } from '../oauth/oauth-server.adapter';
import { readOAuthOrigins } from '../oauth/oauth.environment';
import { type RelyingParty, readRelyingParty } from './auth.environment';
import { usernameSchema } from './credentials.schema';
import { hashPassword, isPasswordMatchingHash } from './password-hash.utils';

const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
const MILLISECONDS_PER_SECOND = 1_000;
const SECONDS_PER_DAY = HOURS_PER_DAY * MINUTES_PER_HOUR * SECONDS_PER_MINUTE;
const SESSION_LIFETIME_DAYS = 30;
const REFRESH_TOKEN_LIFETIME_DAYS = 90;
const ACCESS_TOKEN_LIFETIME_SECONDS = MINUTES_PER_HOUR * SECONDS_PER_MINUTE;
const REUSE_SECONDS_COVERING_PARALLEL_REFRESHES_OF_ONE_CONNECTOR = 2;
const SECOND_LOST_WHEN_THE_ROTATION_MOMENT_IS_ROUNDED_DOWN = 1;
const PRAGMA_SCOPE = 'pragma';
const CONSENT_PATH = '/oauth/consent';
const MCP_PATH = '/mcp';
const DEVELOPMENT_STAGE = 'dev';

export const SESSION_COOKIE_NAME = 'pragma_session';
export const SESSION_LIFETIME_SECONDS = SESSION_LIFETIME_DAYS * SECONDS_PER_DAY;
export const SESSION_LIFETIME_MS = SESSION_LIFETIME_SECONDS * MILLISECONDS_PER_SECOND;

type PragmaPlugins = [UsernamePlugin, PasskeyPlugin, OAuthServerPlugin];

export type PragmaAccountHandling = AccountHandling<PragmaPlugins>;

export interface AccountHandlingEnvironment {
  readonly relyingParty: RelyingParty;
  readonly issuer: string;
  readonly consentOrigin: string;
  readonly isSecure: boolean;
}

function isValidUsername(username: string): boolean {
  return usernameSchema.safeParse(username).success;
}

// @FollowsBlueprint adapter-external-service
export function buildAccountHandlingSettings(environment: AccountHandlingEnvironment) {
  const plugins: PragmaPlugins = [
    buildUsernamePlugin({
      isValidUsername,
      minLength: USERNAME_MIN_LENGTH,
      maxLength: USERNAME_MAX_LENGTH,
    }),
    buildPasskeyPlugin({
      relyingPartyId: environment.relyingParty.id,
      origins: [environment.relyingParty.origin],
      userVerification: 'preferred',
      registration: { kind: 'session' },
    }),
    buildOAuthServerPlugin({
      scopes: [PRAGMA_SCOPE],
      consentPage: `${environment.consentOrigin}${CONSENT_PATH}`,
      accessTokenLifetimeSeconds: ACCESS_TOKEN_LIFETIME_SECONDS,
      refreshTokenLifetimeSeconds: REFRESH_TOKEN_LIFETIME_DAYS * SECONDS_PER_DAY,
      refreshReuseIntervalSeconds:
        REUSE_SECONDS_COVERING_PARALLEL_REFRESHES_OF_ONE_CONNECTOR +
        SECOND_LOST_WHEN_THE_ROTATION_MOMENT_IS_ROUNDED_DOWN,
    }),
  ];
  return {
    appName: environment.relyingParty.name,
    baseUrl: environment.issuer,
    trustedOrigins: [
      ...new Set([environment.consentOrigin, environment.relyingParty.origin, environment.issuer]),
    ],
    emailField: 'login' as const,
    session: {
      cookieName: SESSION_COOKIE_NAME,
      lifetimeSeconds: SESSION_LIFETIME_SECONDS,
      sameSite: 'strict' as const,
      secure: environment.isSecure,
    },
    passwordHashing: {
      hash: hashPassword,
      verify: isPasswordMatchingHash,
      minLength: PASSWORD_MIN_LENGTH,
      maxLength: PASSWORD_MAX_LENGTH,
    },
    plugins,
  };
}

export function selectProtectedResourceIdentifier(issuer: string): string {
  return `${issuer}${MCP_PATH}`;
}

export const PROTECTED_RESOURCE_NAME = 'pragma';

export function readAccountHandlingEnvironment(): AccountHandlingEnvironment {
  const origins = readOAuthOrigins();
  return {
    relyingParty: readRelyingParty(),
    issuer: origins.issuer,
    consentOrigin: origins.consentOrigin,
    isSecure: process.env.STAGE !== DEVELOPMENT_STAGE,
  };
}
