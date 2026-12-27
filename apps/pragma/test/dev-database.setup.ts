import { seedWithStableIds } from '@borso/shared/persistence/database/local-schema';
import { SEED_MEMBERS } from '../api/src/__test/test-seed-fixture.core';
import { seedTodayPractice } from '../api/src/__test/test-seed-edge-cases.service';
import { seedPreviewFixture } from '../api/src/__test/test-seed.service';
import { getDatabase } from '../api/src/database/client';
import { setup as applyMigrations } from './setup-postgres';

const DEFAULT_API_PORT = 3008;
const DEVELOPMENT_API_ORIGIN = `http://localhost:${process.env.PORT ?? String(DEFAULT_API_PORT)}`;

async function prepareDevelopmentDatabase(): Promise<void> {
  await applyMigrations();
  const now = new Date();
  const summary = await seedWithStableIds('pragma', async () => {
    const seeded = await seedPreviewFixture(now, DEVELOPMENT_API_ORIGIN);
    await seedTodayPractice(now);
    return seeded;
  });
  await getDatabase().$client.end();
  process.stdout.write(
    `[dev:db] migrations applied, fixture seeded: ${String(summary.members)} members, shared password "${summary.adminPassword}"\n` +
      `[dev:db] sign in as any of: ${SEED_MEMBERS.map((member) => member.username).join(', ')}\n`,
  );
}

await prepareDevelopmentDatabase();
