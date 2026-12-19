import {
  type AccountHandling,
  buildOAuthServerPlugin,
  buildPasskeyPlugin,
  createAccountHandling,
  type OAuthServerPlugin,
  type PasskeyPlugin,
} from '@borso/shared/account-handling/account-handling';
import { sharedAccountHandlingTables } from '@borso/shared/account-handling/account-handling-schema';
import { ensureOAuthResource } from '@borso/shared/account-handling/oauth-resource';
import { selectConsentPage, selectProtectedResource, TALOS_SCOPE } from '../oauth/oauth.core';
import { readOAuthIssuer } from '../oauth/oauth.environment';
import { ACCESS_TOKEN_LIFETIME_SECONDS, REFRESH_TOKEN_LIFETIME_SECONDS } from '../oauth/token.core';
import { ACCOUNT_HANDLING_APP_NAME, OWNER_PASSKEY_USER, selectSessionSettings } from './auth.core';
import { readRelyingParty, readStage } from './auth.environment';
import { insertUserIfMissing, readAccountHandlingDatabase } from './auth.repository';
import { authUserTable } from './auth.schema';

export type TalosAccountHandling = AccountHandling<[PasskeyPlugin, OAuthServerPlugin]>;

const OAUTH_RESOURCE_NAME = 'talos';
const REUSE_SECONDS_SO_A_REPLAYED_REFRESH_ALWAYS_REVOKES = 0;

let readAccountHandling: (() => Promise<TalosAccountHandling>) | null = null;
let ensuredResource: Promise<void> | null = null;

async function resolveOwner(): Promise<typeof OWNER_PASSKEY_USER> {
  return await Promise.resolve(OWNER_PASSKEY_USER);
}

async function attachPasskeyToOwner(): Promise<{ userId: string }> {
  await insertUserIfMissing(
    { id: OWNER_PASSKEY_USER.id, name: OWNER_PASSKEY_USER.name, login: OWNER_PASSKEY_USER.name },
    new Date(),
  );
  return { userId: OWNER_PASSKEY_USER.id };
}

function buildAccountHandling(): () => Promise<TalosAccountHandling> {
  const issuer = readOAuthIssuer();
  const relyingParty = readRelyingParty();
  return createAccountHandling({
    appName: ACCOUNT_HANDLING_APP_NAME,
    baseUrl: issuer,
    trustedOrigins: relyingParty.origins,
    database: readAccountHandlingDatabase(),
    tables: { user: authUserTable, ...sharedAccountHandlingTables },
    emailField: 'login',
    session: selectSessionSettings(readStage()),
    plugins: [
      buildPasskeyPlugin({
        relyingPartyId: relyingParty.id,
        origins: relyingParty.origins,
        userVerification: 'preferred',
        registration: {
          kind: 'resolved',
          resolveUser: resolveOwner,
          afterVerification: attachPasskeyToOwner,
        },
      }),
      buildOAuthServerPlugin({
        scopes: [TALOS_SCOPE],
        consentPage: selectConsentPage(issuer),
        accessTokenLifetimeSeconds: ACCESS_TOKEN_LIFETIME_SECONDS,
        refreshTokenLifetimeSeconds: REFRESH_TOKEN_LIFETIME_SECONDS,
        refreshReuseIntervalSeconds: REUSE_SECONDS_SO_A_REPLAYED_REFRESH_ALWAYS_REVOKES,
      }),
    ],
  });
}

export async function ensureTalosOAuthResource(): Promise<void> {
  await ensureOAuthResource(
    readAccountHandlingDatabase(),
    selectProtectedResource(readOAuthIssuer()),
    OAUTH_RESOURCE_NAME,
  );
}

async function ensureResourceOfThisInstance(): Promise<void> {
  ensuredResource ??= ensureTalosOAuthResource().catch((error: unknown) => {
    ensuredResource = null;
    throw error;
  });
  await ensuredResource;
}

// @FollowsBlueprint adapter-external-service
export async function getAccountHandling(): Promise<TalosAccountHandling> {
  readAccountHandling ??= buildAccountHandling();
  await ensureResourceOfThisInstance();
  return await readAccountHandling();
}
