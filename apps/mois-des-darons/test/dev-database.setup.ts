import { seedWithStableIds } from '@borso/shared/persistence/database/local-schema';
import { SEED_MEMBERS } from '../api/src/__test/test-seed-fixture.core';
import { seedMonth } from '../api/src/__test/test-seed.service';
import { SIGN_IN_BUDGET } from '../api/src/accounts/account-attempt.core';
import { getDatabase } from '../api/src/database/client';
import {
  DEVELOPMENT_PHOTOS_FOLDER,
  openLocalPhotoStore,
} from '../api/src/photos/local-photo-store.adapter';
import { usePhotoStore } from '../api/src/photos/photo-store.setup';
import { setup as applyMigrations } from './setup-postgres';

const RUNNING_MONTH = '2027-01-17T12:00:00+01:00';

function composePseudoList(isAdmin: boolean): string {
  return SEED_MEMBERS.filter((member) => member.isAdmin === isAdmin)
    .map((member) => member.pseudo)
    .join(', ');
}

// @FollowsBlueprint test-global-setup
async function prepareDevelopmentDatabase(): Promise<void> {
  await applyMigrations();
  usePhotoStore(openLocalPhotoStore(DEVELOPMENT_PHOTOS_FOLDER));
  const summary = await seedWithStableIds(
    'mois-des-darons',
    async () => await seedMonth(new Date()),
  );
  await getDatabase().$client.end();
  process.stdout.write(
    `[dev:db] migrations applied, month seeded around ${summary.now}: ${String(summary.tasks)} tasks, ${String(summary.successes)} successes, shared password "${summary.password}"\n` +
      `[dev:db] sign in as an admin: ${composePseudoList(true)}. As a member: ${composePseudoList(false)}\n` +
      `[dev:db] ${String(SIGN_IN_BUDGET.maxAttempts)} sign-ins every ${String(SIGN_IN_BUDGET.windowMs / 60_000)} minutes, then 429. So a script signs each member in once and keeps the cookies. A restart resets the count.\n` +
      `[dev:db] to live on 17 January, run in the page of each browser session, since the clock is a cookie, then sign in: for (const [path, method] of [['clock', 'PUT'], ['seed', 'POST']]) await fetch('/api/__test/' + path, { method, headers: { 'content-type': 'application/json' }, body: '{"now":"${RUNNING_MONTH}"}' })\n`,
  );
}

await prepareDevelopmentDatabase();
