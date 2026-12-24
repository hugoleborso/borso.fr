import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import postgres from 'postgres';

const MIGRATION_FILE_PATTERN = /^\d+_[A-Za-z0-9_-]+\.sql$/;
const STATEMENT_BREAKPOINT = '--> statement-breakpoint';
const CLOSE_TIMEOUT_SECONDS = 5;

function readMigrationStatements(migrationsDirectory: string): readonly string[] {
  return readdirSync(migrationsDirectory)
    .filter((name) => MIGRATION_FILE_PATTERN.test(name))
    .toSorted()
    .flatMap((file) =>
      readFileSync(join(migrationsDirectory, file), 'utf8').split(STATEMENT_BREAKPOINT),
    )
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);
}

async function runOnDatabase<Answer>(
  databaseUrl: string,
  work: (sql: postgres.Sql) => Promise<Answer>,
): Promise<Answer> {
  const sql = postgres(databaseUrl, { max: 1, onnotice: () => undefined });
  try {
    return await work(sql);
  } finally {
    await sql.end({ timeout: CLOSE_TIMEOUT_SECONDS });
  }
}

async function rebuildSchema(sql: postgres.Sql, statements: readonly string[]): Promise<void> {
  await sql.unsafe('DROP SCHEMA IF EXISTS public CASCADE');
  await sql.unsafe('CREATE SCHEMA public');
  for (const statement of statements) await sql.unsafe(statement);
}

export async function recreateLocalSchema(
  databaseUrl: string,
  migrationsDirectory: string,
): Promise<void> {
  const statements = readMigrationStatements(migrationsDirectory);
  await runOnDatabase(databaseUrl, (sql) => rebuildSchema(sql, statements));
}

export async function keepOrRecreateLocalSchema(
  databaseUrl: string,
  migrationsDirectory: string,
): Promise<'kept' | 'recreated'> {
  const statements = readMigrationStatements(migrationsDirectory);
  const fingerprint = createHash('sha256').update(statements.join('\n')).digest('hex');
  return await runOnDatabase(databaseUrl, async (sql) => {
    const [schema] = await sql<{ fingerprint: string | null }[]>`
      select obj_description(oid, 'pg_namespace') as fingerprint from pg_namespace where nspname = 'public'`;
    if (schema?.fingerprint === fingerprint) return 'kept';
    await rebuildSchema(sql, statements);
    await sql.unsafe(`COMMENT ON SCHEMA public IS '${fingerprint}'`);
    return 'recreated';
  });
}

export function requireDatabaseUrl(app: string): string {
  const databaseUrl = process.env.DATABASE_URL;
  if (databaseUrl === undefined || databaseUrl.length === 0) {
    throw new Error(
      `${app} back-e2e: DATABASE_URL must be set. Run via \`pnpm --filter @borso-app/${app} run test:e2e\`, which boots the sandbox Postgres.`,
    );
  }
  return databaseUrl;
}
