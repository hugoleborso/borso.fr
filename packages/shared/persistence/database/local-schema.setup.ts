import nodeCrypto, { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import postgres from 'postgres';

const MIGRATION_FILE_PATTERN = /^\d+_[A-Za-z0-9_-]+\.sql$/;
const MIGRATIONS_FROM_SETUP_FILE = '../api/src/database/migrations';
const STATEMENT_BREAKPOINT = '--> statement-breakpoint';
const CLOSE_TIMEOUT_SECONDS = 5;
const UUID_NODE_LENGTH = 12;
const FIRST_GROUP = 0;
const WORKER_DATABASE = /_worker_\d+$/u;

interface DatabaseSuite {
  readonly name: string;
  readonly maxWorkers: number;
  readonly sequence: { readonly groupOrder: number };
}

function readMigrationStatements(setupFileUrl: string): readonly string[] {
  const migrationsDirectory = fileURLToPath(new URL(MIGRATIONS_FROM_SETUP_FILE, setupFileUrl));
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

export async function recreateLocalSchema(app: string, setupFileUrl: string): Promise<void> {
  const statements = readMigrationStatements(setupFileUrl);
  await runOnDatabase(requireDatabaseUrl(app), (sql) => rebuildSchema(sql, statements));
}

function databaseNameOfWorker(databaseUrl: string, worker: number | string): string {
  return `${new URL(databaseUrl).pathname.slice(1)}_worker_${worker}`;
}

export function pointAtDatabaseOfWorker(databaseUrl: string, worker: number | string): string {
  const url = new URL(databaseUrl);
  url.pathname = `/${databaseNameOfWorker(databaseUrl, worker)}`;
  return url.href;
}

export function pointWorkerAtItsDatabase(app: string): void {
  const databaseUrl = requireDatabaseUrl(app);
  const worker = process.env.VITEST_POOL_ID;
  if (worker === undefined) throw new Error('VITEST_POOL_ID is not set: run through vitest');
  if (WORKER_DATABASE.test(new URL(databaseUrl).pathname)) return;
  process.env.DATABASE_URL = pointAtDatabaseOfWorker(databaseUrl, worker);
}

export async function copyDatabasePerWorker(
  app: string,
  { name: suite, maxWorkers, sequence }: DatabaseSuite,
): Promise<void> {
  if (sequence.groupOrder !== FIRST_GROUP)
    throw new Error(
      `${suite} must run in group ${FIRST_GROUP}: vitest frees the last worker number of a group once the next group has started, so two workers would share one database`,
    );
  const databaseUrl = requireDatabaseUrl(app);
  const template = new URL(databaseUrl).pathname.slice(1);
  const maintenanceUrl = new URL(databaseUrl);
  maintenanceUrl.pathname = '/postgres';
  await runOnDatabase(maintenanceUrl.href, async (sql) => {
    for (let worker = 1; worker <= maxWorkers; worker += 1) {
      const name = databaseNameOfWorker(databaseUrl, worker);
      await sql.unsafe(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
      await sql.unsafe(`CREATE DATABASE "${name}" TEMPLATE "${template}"`);
    }
  });
}

export async function keepOrRecreateLocalSchema(app: string, setupFileUrl: string): Promise<void> {
  const statements = readMigrationStatements(setupFileUrl);
  const fingerprint = createHash('sha256').update(statements.join('\n')).digest('hex');
  const isKept = await runOnDatabase(requireDatabaseUrl(app), async (sql) => {
    const [schema] = await sql<{ fingerprint: string | null }[]>`
      select obj_description(oid, 'pg_namespace') as fingerprint from pg_namespace where nspname = 'public'`;
    if (schema?.fingerprint === fingerprint) return true;
    await rebuildSchema(sql, statements);
    await sql.unsafe(`COMMENT ON SCHEMA public IS '${fingerprint}'`);
    return false;
  });
  process.stdout.write(
    isKept
      ? `[dev:db] migrations unchanged, so the local data is kept; scripts/local-postgres.sh wipe ${app} empties it\n`
      : '[dev:db] migrations applied to an empty database\n',
  );
}

async function countInsteadOfDrawing<Answer>(work: () => Promise<Answer>): Promise<Answer> {
  const draws = [nodeCrypto, globalThis.crypto].map((source) => ({
    source,
    draw: source.randomUUID.bind(source),
  }));
  let count = 0;
  const countUuid = (): ReturnType<typeof nodeCrypto.randomUUID> => {
    count += 1;
    return `00000000-0000-4000-8000-${String(count).padStart(UUID_NODE_LENGTH, '0')}`;
  };
  for (const { source } of draws) source.randomUUID = countUuid;
  syncBuiltinESMExports();
  try {
    return await work();
  } finally {
    for (const { source, draw } of draws) source.randomUUID = draw;
    syncBuiltinESMExports();
  }
}

export async function seedWithStableIds<Answer>(
  app: string,
  seed: () => Promise<Answer>,
): Promise<Answer> {
  return await runOnDatabase(requireDatabaseUrl(app), async (sql) => {
    const columns = await sql<{ table: string; column: string }[]>`
      select table_name as table, column_name as column from information_schema.columns
      where table_schema = 'public' and column_default = 'gen_random_uuid()'`;
    for (const { table, column } of columns) {
      await sql.unsafe(`CREATE SEQUENCE "stable_${table}"; ALTER TABLE "${table}" ALTER COLUMN "${column}" SET DEFAULT
        overlay(overlay(md5('${table}' || nextval('"stable_${table}"')) placing '4' from 13) placing '8' from 17)::uuid`);
    }
    return await countInsteadOfDrawing(seed);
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
