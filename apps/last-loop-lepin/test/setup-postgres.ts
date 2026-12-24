import { fileURLToPath } from 'node:url';
import {
  recreateLocalSchema,
  requireDatabaseUrl,
} from '@borso/shared/persistence/database/local-schema';

export const MIGRATIONS_DIRECTORY = fileURLToPath(
  new URL('../api/src/database/migrations', import.meta.url),
);

function setProcessEnv(databaseUrl: string): void {
  process.env.DATABASE_URL = databaseUrl;
  process.env.STAGE = 'dev';
  process.env.PHOTOS_BUCKET = 'last-loop-lepin-test-photos';
  delete process.env.ALLOWED_ORIGIN;
  delete process.env.PIN_HASH;
  delete process.env.JWT_SECRET;
}

/**
 * @Blueprint test-global-setup
 * @BlueprintName Test Global Setup
 * @BlueprintUsage Use for the vitest `globalSetup` of a suite that needs a real database, which takes its database from the environment.
 * @BlueprintDescription Requires the `DATABASE_URL` that `test:e2e` and CI provide and refuses to start without one, then applies the migration files off disk rather than the Drizzle objects, so the suite runs against the artefact the deploy applies. It boots nothing, so there is no teardown: a container fallback here ran in neither CI nor `test:e2e`, and its library carried five of the advisories PR #274 cleared.
 */
export async function setup(): Promise<void> {
  const databaseUrl = requireDatabaseUrl('last-loop-lepin');
  await recreateLocalSchema(databaseUrl, MIGRATIONS_DIRECTORY);
  setProcessEnv(databaseUrl);
}
