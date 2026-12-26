import { recreateLocalSchema } from '@borso/shared/persistence/database/local-schema';

// @FollowsBlueprint test-global-setup
export async function setup(): Promise<void> {
  await recreateLocalSchema('skull-king', import.meta.url);
  process.env.STAGE = 'dev';
  process.env.WEBAUTHN_RELYING_PARTY_ID = 'localhost';
  process.env.WEBAUTHN_ORIGIN = 'http://localhost:5178';
}
