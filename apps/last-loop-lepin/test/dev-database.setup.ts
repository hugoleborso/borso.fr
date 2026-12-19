import { setup as applyMigrations } from './setup-postgres';

const DEVELOPMENT_ORGANISER_EMAIL = 'organiser@last-loop-lepin.test';

async function prepareDevelopmentDatabase(): Promise<void> {
  await applyMigrations();
  process.stdout.write(
    `[dev:db] migrations applied, test sign-in as ${DEVELOPMENT_ORGANISER_EMAIL} on /compte\n`,
  );
}

await prepareDevelopmentDatabase();
