import { recreateLocalSchema } from '@borso/shared/persistence/database/local-schema';

const LOCAL_SITE_ORIGIN = 'http://localhost:5182';
const FIRST_ADMIN_PSEUDO = 'Grand Daron';

// @FollowsBlueprint test-global-setup
export async function setup(): Promise<void> {
  await recreateLocalSchema('mois-des-darons', import.meta.url);
  process.env.STAGE = 'dev';
  process.env.OAUTH_ISSUER = LOCAL_SITE_ORIGIN;
  process.env.OAUTH_CONSENT_ORIGIN = LOCAL_SITE_ORIGIN;
  process.env.ALLOW_TEST_SEED = '1';
  process.env.FIRST_ADMIN_PSEUDO = FIRST_ADMIN_PSEUDO;
}
