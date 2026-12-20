#!/usr/bin/env tsx

import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { z } from 'zod';

const REPOSITORY_ROOT = resolve(import.meta.dirname, '..');
const LINTER = join(REPOSITORY_ROOT, 'node_modules', '.bin', 'dsql-lint');
const APPS_FOLDER = 'apps';
const MIGRATIONS_FOLDER = join('api', 'src', 'database', 'migrations');
const MIGRATION_EXTENSION = '.sql';
const RULES_THE_MIGRATION_RUNNER_REWRITES = new Set(['index_async', 'index_using']);
const LINTER_EXIT_CODES_WITH_A_REPORT = new Set([0, 1]);
const MAXIMUM_REPORT_BYTES = 64 * 1024 * 1024;
const HOOK_PREFIX = '[check-migration-sql-dsql-lint]';

const diagnosticSchema = z.object({
  rule: z.string(),
  line: z.number().nullable(),
  message: z.string(),
});

const reportSchema = z.object({
  files: z.array(
    z.object({
      file: z.string(),
      diagnostics: z.array(diagnosticSchema),
      error: z.string().nullable(),
    }),
  ),
});

function listEveryMigration(): readonly string[] {
  const appsFolder = join(REPOSITORY_ROOT, APPS_FOLDER);
  return readdirSync(appsFolder)
    .map((app) => join(appsFolder, app, MIGRATIONS_FOLDER))
    .filter((folder) => existsSync(folder))
    .flatMap((folder) =>
      readdirSync(folder)
        .filter((name) => name.endsWith(MIGRATION_EXTENSION))
        .map((name) => join(folder, name)),
    )
    .sort();
}

function listGivenMigrations(paths: readonly string[]): readonly string[] {
  return paths
    .map((path) => (isAbsolute(path) ? path : resolve(process.cwd(), path)))
    .filter((path) => existsSync(path));
}

function lint(migrations: readonly string[]): z.infer<typeof reportSchema> {
  const run = spawnSync(LINTER, ['--format', 'json', ...migrations], {
    encoding: 'utf8',
    maxBuffer: MAXIMUM_REPORT_BYTES,
  });
  if (run.error !== undefined) {
    console.error(
      `${HOOK_PREFIX} could not start ${relative(REPOSITORY_ROOT, LINTER)} (${run.error.message}). Run \`pnpm install\`; @aws/dsql-lint is a root devDependency.`,
    );
    process.exit(1);
  }
  if (run.status === null || !LINTER_EXIT_CODES_WITH_A_REPORT.has(run.status)) {
    console.error(
      `${HOOK_PREFIX} dsql-lint exited ${String(run.status)} without a report:\n${run.stderr}`,
    );
    process.exit(1);
  }
  return reportSchema.parse(JSON.parse(run.stdout));
}

const givenPaths = process.argv.slice(2);
const migrations = givenPaths.length === 0 ? listEveryMigration() : listGivenMigrations(givenPaths);
if (migrations.length === 0) {
  console.log(`${HOOK_PREFIX} no migration to lint`);
  process.exit(0);
}

const report = lint(migrations);
const refusals: string[] = [];
const mutedCounts = new Map<string, number>();
for (const { file, diagnostics, error } of report.files) {
  const shownFile = relative(REPOSITORY_ROOT, resolve(file));
  if (error !== null) refusals.push(`${shownFile}: ${error}`);
  for (const { rule, line, message } of diagnostics) {
    if (RULES_THE_MIGRATION_RUNNER_REWRITES.has(rule)) {
      mutedCounts.set(rule, (mutedCounts.get(rule) ?? 0) + 1);
    } else {
      refusals.push(`${shownFile}:${String(line ?? 0)}: ${rule}: ${message}`);
    }
  }
}

if (refusals.length > 0) {
  console.error('DSQL-incompatible migration statements found by @aws/dsql-lint:');
  for (const refusal of refusals) console.error(`  - ${refusal}`);
  console.error(
    '\nRewrite each statement as the message suggests; `pnpm exec dsql-lint --fix <file>` writes a DSQL-compatible copy. See docs/knowledge/dsql-postgres-compat-gaps.md.',
  );
  process.exit(1);
}

const muted = [...mutedCounts.entries()].map(([rule, count]) => `${rule} ${String(count)}`);
console.log(
  `${HOOK_PREFIX} ${String(migrations.length)} migration(s) pass; muted because the migration runner rewrites them: ${muted.length === 0 ? 'none' : muted.join(', ')}`,
);
