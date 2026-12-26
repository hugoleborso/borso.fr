import { recreateLocalSchema } from '@borso/shared/persistence/database/local-schema';

const LOCAL_ORIGIN = 'http://localhost';
const LOCAL_ACCOUNT_HANDLING_VARIABLES = {
  WEBAUTHN_RELYING_PARTY_ID: 'localhost',
  WEBAUTHN_ORIGIN: LOCAL_ORIGIN,
  OAUTH_ISSUER: LOCAL_ORIGIN,
  OAUTH_CONSENT_ORIGIN: LOCAL_ORIGIN,
};

export async function setup(): Promise<void> {
  await recreateLocalSchema('pragma', import.meta.url);
  process.env.STAGE = 'dev';
  for (const [name, value] of Object.entries(LOCAL_ACCOUNT_HANDLING_VARIABLES)) {
    process.env[name] ??= value;
  }
}
