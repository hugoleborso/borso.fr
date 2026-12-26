import { recreateLocalSchema } from '@borso/shared/persistence/database/local-schema';

// @FollowsBlueprint test-global-setup
export async function setup(): Promise<void> {
  await recreateLocalSchema('banana-rush', import.meta.url);
  process.env.STAGE = 'dev';
}
