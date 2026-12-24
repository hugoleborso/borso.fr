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
  await recreateLocalSchema(requireDatabaseUrl('archipel'), MIGRATIONS_DIRECTORY);
  process.env.STAGE = 'dev';
  process.env.WEBAUTHN_RELYING_PARTY_ID = 'localhost';
  process.env.WEBAUTHN_ORIGIN = 'http://localhost:5181';
}
