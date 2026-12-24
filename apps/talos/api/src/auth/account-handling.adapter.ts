import {
  type AccountHandling,
  buildPasskeyPlugin,
  createAccountHandling,
  type PasskeyPlugin,
} from '@borso/shared/account-handling/account-handling';
import { sharedAccountHandlingTables } from '@borso/shared/account-handling/account-handling-schema';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { ACCOUNT_HANDLING_APP_NAME, OWNER_PASSKEY_USER, selectSessionSettings } from './auth.core';
import { readRelyingParty, readStage } from './auth.environment';
import { insertUserIfMissing, readAccountHandlingDatabase } from './auth.repository';
import { authUserTable } from './auth.schema';

export type TalosAccountHandling = AccountHandling<[PasskeyPlugin]>;

let readAccountHandling: (() => Promise<TalosAccountHandling>) | null = null;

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
  const relyingParty = readRelyingParty();
  return createAccountHandling({
    appName: ACCOUNT_HANDLING_APP_NAME,
    baseUrl: relyingParty.siteOrigin,
    trustedOrigins: relyingParty.origins,
    database: readAccountHandlingDatabase(),
    tables: { user: authUserTable, ...sharedAccountHandlingTables },
    emailField: 'login',
    recordFailure: addWideEventFields,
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
    ],
  });
}

// @FollowsBlueprint adapter-external-service
export async function getAccountHandling(): Promise<TalosAccountHandling> {
  readAccountHandling ??= buildAccountHandling();
  return await readAccountHandling();
}
