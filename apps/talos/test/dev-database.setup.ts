import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { seedWithStableIds } from '@borso/shared/persistence/database/local-schema';
import postgres from 'postgres';
import { recordAgentChanges } from '../api/src/agent/agent.service';
import {
  OWNER_PASSKEY_USER,
  SESSION_COOKIE_NAME,
  SESSION_LIFETIME_SECONDS,
} from '../api/src/auth/auth.core';
import { signSessionToken } from '../api/src/auth/session-token.utils';
import { changeRequestSchema } from '../api/src/memory/memory-changes.schema';
import { MEMORY_SEED } from './memory-fixture';
import { setup as applyMigrations } from './setup-postgres';

const SEEDED_SESSION_ID = 'dev-seeded-sign-in';
const SIGNING_SECRET_ROW = 1;
const SIGNING_SECRET_BYTES = 32;
const SESSION_TOKEN_BYTES = 24;
const MILLISECONDS_PER_SECOND = 1000;
const SEED_KEY = 'dev-seed';
const SITE_URL = 'http://localhost:5180';
const LIVE_SEED_PATH = new URL('./dev-live-seed.json', import.meta.url);
const DAY_PLACEHOLDER = /\{\{day([+-]\d+)\}\}/g;
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;
const ISO_DAY_LENGTH = 'YYYY-MM-DD'.length;

function readSeedDatedFrom(day: string): unknown {
  const dayStart = new Date(`${day}T00:00:00Z`).getTime();
  const dated = readFileSync(LIVE_SEED_PATH, 'utf8').replace(
    DAY_PLACEHOLDER,
    (_placeholder, offset: string) =>
      new Date(dayStart + Number(offset) * MILLISECONDS_PER_DAY)
        .toISOString()
        .slice(0, ISO_DAY_LENGTH),
  );
  return JSON.parse(dated);
}

function toOperations(seed: unknown): unknown[] {
  return Array.isArray(seed) ? seed : [];
}

const databaseUrl = process.env.DATABASE_URL ?? '';
const now = new Date();
const day = now.toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });
const operations = [...toOperations(MEMORY_SEED), ...toOperations(readSeedDatedFrom(day))];
await applyMigrations();
process.stdout.write('[dev:db] local database recreated from the seed\n');

const sessionToken = randomBytes(SESSION_TOKEN_BYTES).toString('base64url');
const sessionExpiry = new Date(now.getTime() + SESSION_LIFETIME_SECONDS * MILLISECONDS_PER_SECOND);
const sql = postgres(databaseUrl, { max: 1, onnotice: () => undefined });
await sql`
  insert into auth_signing_secret (id, secret, created_at)
  values (${SIGNING_SECRET_ROW}, ${randomBytes(SIGNING_SECRET_BYTES).toString('hex')}, ${now})
  on conflict (id) do nothing`;
const [signingSecret] = await sql<{ secret: string }[]>`
  select secret from auth_signing_secret where id = ${SIGNING_SECRET_ROW}`;
await sql`
  insert into auth_user (id, name, login, email_verified, created_at, updated_at)
  values (${OWNER_PASSKEY_USER.id}, ${OWNER_PASSKEY_USER.name}, ${OWNER_PASSKEY_USER.name}, false, ${now}, ${now})
  on conflict (id) do nothing`;
await sql`
  insert into auth_session (id, token, user_id, expires_at, created_at, updated_at)
  values (${SEEDED_SESSION_ID}, ${sessionToken}, ${OWNER_PASSKEY_USER.id}, ${sessionExpiry}, ${now}, ${now})
  on conflict (id) do update set token = excluded.token, expires_at = excluded.expires_at`;
await sql.end();

const seed = changeRequestSchema.parse({
  idempotencyKey: SEED_KEY,
  actor: 'import',
  operations,
});
await seedWithStableIds('talos', async () => await recordAgentChanges(seed, 'mac'));
const cookie = signSessionToken(sessionToken, signingSecret?.secret ?? '');
process.stdout.write(
  '[dev:db] mémoire de démonstration en base\n' +
    `[dev:db] seeded sign-in, no passkey needed: cookie ${SESSION_COOKIE_NAME}=${cookie}\n` +
    `[dev:db] agent-browser cookies set ${SESSION_COOKIE_NAME} '${cookie}' --url ${SITE_URL} && agent-browser open ${SITE_URL}/\n`,
);
process.exit(0);
