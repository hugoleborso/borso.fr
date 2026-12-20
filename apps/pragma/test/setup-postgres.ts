import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';

const HERE = dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = resolve(HERE, '..');
const MIGRATIONS_DIR = join(WORKSPACE_ROOT, 'api', 'src', 'database', 'migrations');

const MIGRATION_FILE_PATTERN = /^\d+_[A-Za-z0-9_-]+\.sql$/;
const STATEMENT_BREAKPOINT = '--> statement-breakpoint';
const LOCAL_ORIGIN = 'http://localhost';
const LOCAL_ACCOUNT_HANDLING_VARIABLES = {
  WEBAUTHN_RELYING_PARTY_ID: 'localhost',
  WEBAUTHN_ORIGIN: LOCAL_ORIGIN,
  OAUTH_ISSUER: LOCAL_ORIGIN,
  OAUTH_CONSENT_ORIGIN: LOCAL_ORIGIN,
};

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
    await sql.unsafe('DROP SCHEMA IF EXISTS public CASCADE');
    await sql.unsafe('CREATE SCHEMA public');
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
  for (const [name, value] of Object.entries(LOCAL_ACCOUNT_HANDLING_VARIABLES)) {
    process.env[name] ??= value;
  }
}
