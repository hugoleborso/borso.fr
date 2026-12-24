import { attachMigration, nameFailedStatement } from './failed-statement.utils.js';
import { isDropOfPendingBuild } from './index-build-barrier.utils.js';
import type { StatementRow } from './index-build-jobs.utils.js';
import { settleInFlightIndexBuilds, settleIndexBuild } from './index-build-wait.js';
import { selectPendingMigrations } from './pending-migrations.utils.js';
import { splitStatements } from './statement-rewrites.utils.js';
import type { SchemaConnection } from './schema-connection.js';

export interface Migration {
  readonly name: string;
  readonly sql: string;
}

interface SubmittedStatement {
  readonly statement: string;
  readonly rows: readonly StatementRow[];
}

interface SubmittedMigration {
  readonly name: string;
  readonly statements: readonly SubmittedStatement[];
}

export async function readAppliedMigrationNames(
  sql: SchemaConnection,
  schemaName: string,
): Promise<ReadonlySet<string>> {
  const applied = await sql.unsafe<{ name: string }[]>(
    `SELECT name FROM "${schemaName}"._migrations`,
  );
  return new Set(applied.map((row) => row.name));
}

async function runStatement(
  sql: SchemaConnection,
  migrationName: string,
  statement: string,
): Promise<readonly StatementRow[]> {
  try {
    return await sql.unsafe<StatementRow[]>(statement);
  } catch (error) {
    throw nameFailedStatement(error, migrationName, statement);
  }
}

async function settleStatements(
  sql: SchemaConnection,
  schemaName: string,
  { name, statements }: SubmittedMigration,
  indexBuildDeadline: number,
): Promise<void> {
  for (const { statement, rows } of statements) {
    try {
      await settleIndexBuild(sql, schemaName, statement, rows, indexBuildDeadline);
    } catch (error) {
      throw attachMigration(error, name);
    }
  }
}

async function settleAndRecord(
  sql: SchemaConnection,
  schemaName: string,
  migrations: readonly SubmittedMigration[],
  indexBuildDeadline: number,
): Promise<void> {
  for (const migration of migrations) {
    await settleStatements(sql, schemaName, migration, indexBuildDeadline);
    await sql.unsafe(
      `INSERT INTO "${schemaName}"._migrations(name) VALUES ($1) ON CONFLICT (name) DO NOTHING`,
      [migration.name],
    );
  }
}

export async function applyMigrations(
  sql: SchemaConnection,
  schemaName: string,
  migrations: readonly Migration[],
  indexBuildDeadline: number,
): Promise<readonly string[]> {
  await settleInFlightIndexBuilds(sql, schemaName, indexBuildDeadline);
  const appliedNames = await readAppliedMigrationNames(sql, schemaName);
  const pendingMigrations = selectPendingMigrations(migrations, appliedNames);
  let unrecorded: SubmittedMigration[] = [];
  for (const migration of pendingMigrations) {
    await sql.unsafe(`SET search_path TO "${schemaName}"`);
    let unsettled: SubmittedStatement[] = [];
    for (const statement of splitStatements(migration.sql)) {
      const submitted = [...unrecorded.flatMap((pending) => pending.statements), ...unsettled];
      const isBuildBarrier = isDropOfPendingBuild(
        statement,
        submitted.map((pending) => pending.statement),
      );
      if (isBuildBarrier) {
        await settleAndRecord(sql, schemaName, unrecorded, indexBuildDeadline);
        await settleStatements(
          sql,
          schemaName,
          { name: migration.name, statements: unsettled },
          indexBuildDeadline,
        );
        unrecorded = [];
        unsettled = [];
      }
      unsettled.push({ statement, rows: await runStatement(sql, migration.name, statement) });
    }
    unrecorded.push({ name: migration.name, statements: unsettled });
  }
  await settleAndRecord(sql, schemaName, unrecorded, indexBuildDeadline);
  return pendingMigrations.map((migration) => migration.name);
}
