import { fileURLToPath } from 'node:url';
import {
  recreateLocalSchema,
  requireDatabaseUrl,
} from '@borso/shared/persistence/database/local-schema';

export const MIGRATIONS_DIRECTORY = fileURLToPath(
  new URL('../api/src/database/migrations', import.meta.url),
);

// @FollowsBlueprint test-global-setup
export async function setup(): Promise<void> {
  await recreateLocalSchema(requireDatabaseUrl('banana-rush'), MIGRATIONS_DIRECTORY);
  process.env.STAGE = 'dev';
}
