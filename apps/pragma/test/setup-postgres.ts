import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';

const HERE = dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = resolve(HERE, '..');
const MIGRATIONS_DIR = join(WORKSPACE_ROOT, 'api', 'src', 'database', 'migrations');

const MIGRATION_FILE_PATTERN = /^\d+_[A-Za-z0-9_-]+\.sql$/;
const STATEMENT_BREAKPOINT = '--> statement-breakpoint';

const TRACKED_TABLES = [
  'app_config',
  'audience_suggestion',
  'audience_vote',
  'concert_registration',
  'voting_round',
  'calendar_feed',
  'member_calendar_feed',
  'member_credential',
  'member_passkey',
  'webauthn_challenge',
  'setlist_vote',
  'improvement_vote',
  'improvement',
  'auth_attempt',
  'outreach_template',
  'band_link',
  'bar',
  'sketch_clip',
  'sketch_lane',
  'composition',
  'inspiration',
  'take_comment',
  'take',
  'push_subscription',
  'notification_preference',
  'notification_dispatch',
  'task',
  'transition_comment',
  'setlist_break',
  'setlist_entry',
  'session_setlist',
  'setlist_sheet',
  'setlist',
  'session',
  'presence',
  'mastery_score_change',
  'mastery_override',
  'mastery_default',
  'song',
  'member_instrument',
  'instrument',
  'member',
];

function readMigrationStatements(): readonly string[] {
  const files = readdirSync(MIGRATIONS_DIR)
    .filter((name) => MIGRATION_FILE_PATTERN.test(name))
    .toSorted();
  const statements: string[] = [];
  for (const file of files) {
    const content = readFileSync(join(MIGRATIONS_DIR, file), 'utf8');
    const chunks = content
      .split(STATEMENT_BREAKPOINT)
      .map((chunk) => chunk.trim())
      .filter((chunk) => chunk.length > 0);
    statements.push(...chunks);
  }
  return statements;
}

async function applyMigrations(connectionString: string): Promise<void> {
  const sql = postgres(connectionString, { max: 1, onnotice: () => undefined });
  try {
    await sql.unsafe(`DROP TABLE IF EXISTS ${TRACKED_TABLES.join(', ')} CASCADE`);
    for (const statement of readMigrationStatements()) {
      await sql.unsafe(statement);
    }
  } finally {
    await sql.end({ timeout: 5 });
  }
}

export async function setup(): Promise<void> {
  const externalUrl = process.env.DATABASE_URL;
  if (externalUrl === undefined || externalUrl.length === 0) {
    throw new Error(
      'pragma back-e2e: DATABASE_URL must be set. Run via `pnpm --filter @borso-app/pragma run test:e2e`, which boots the sandbox Postgres.',
    );
  }
  await applyMigrations(externalUrl);
  process.env.STAGE = 'dev';
}
