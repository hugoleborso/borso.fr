import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  baseProps,
  makeSql,
  resetMigrationRunnerMockState,
  state,
} from './helpers/migration-runner-mock.js';
import { captureWideEvents } from './helpers/written-events.js';

vi.mock('postgres', () => ({
  default: vi.fn(() => makeSql()),
}));

vi.mock('@aws-sdk/dsql-signer', () => ({
  DsqlSigner: vi.fn().mockImplementation(function mockDsqlSigner(this: {
    getDbConnectAdminAuthToken: () => Promise<string>;
  }) {
    this.getDbConnectAdminAuthToken = () => Promise.resolve('TOKEN');
  }),
}));

const { handler } = await import('../../src/internal/migration-runner/index.js');

beforeEach(() => {
  resetMigrationRunnerMockState();
});

afterEach(() => {
  vi.clearAllMocks();
});

function runQueries(): readonly string[] {
  return state.unsafeCalls.map((call) => call.query);
}

function countOf(fragment: string): number {
  return runQueries().filter((query) => query.includes(fragment)).length;
}

function positionOf(queries: readonly string[], fragment: string): number {
  return queries.findIndex((query) => query.includes(fragment));
}

function lastPositionOf(queries: readonly string[], fragment: string): number {
  return queries.findLastIndex((query) => query.includes(fragment));
}

// @FollowsBlueprint test-handler-mocked-sdk
describe('migration-runner handler — cloneFromSchema (Neon-branch pattern)', () => {
  it('migrates to the source history, copies its rows, then runs the branch migrations on them', async () => {
    state.existingSchemas.add('prod');
    state.sourceAppliedMigrations.set('prod', ['0001_init.sql']);
    state.tablesPerSchema.set('prod', [
      '_migrations',
      'admin_credentials',
      'admin_sessions',
      'editions',
      'runners',
    ]);
    state.columnsPerTable.set('prod._migrations', ['name', 'applied_at']);
    state.columnsPerTable.set('pr_27._migrations', ['name', 'applied_at']);
    state.columnsPerTable.set('prod.admin_credentials', ['id', 'scrypt_hash', 'updated_at']);
    state.columnsPerTable.set('pr_27.admin_credentials', ['id', 'scrypt_hash', 'updated_at']);
    state.columnsPerTable.set('prod.admin_sessions', ['id']);
    state.columnsPerTable.set('pr_27.admin_sessions', ['id']);
    state.columnsPerTable.set('prod.editions', ['slug', 'display_name']);
    state.columnsPerTable.set('pr_27.editions', ['slug', 'display_name']);
    state.columnsPerTable.set('prod.runners', [
      'edition_slug',
      'slug',
      'display_name',
      'photo_key',
    ]);
    state.columnsPerTable.set('pr_27.runners', [
      'edition_slug',
      'slug',
      'display_name',
      'photo_key',
    ]);

    await handler({
      RequestType: 'Create',
      ResourceProperties: {
        ...baseProps,
        schemaName: 'pr_27',
        migrations: [
          { name: '0001_init.sql', sql: 'CREATE TABLE editions (slug TEXT);' },
          { name: '0002_branch.sql', sql: 'UPDATE editions SET slug = lower(slug);' },
        ],
        cloneFromSchema: {
          sourceSchemaName: 'prod',
          tableBlocklist: ['admin_sessions'],
          columnsToNullify: { runners: ['photo_key'] },
          tablesToReplace: ['admin_credentials'],
        },
      },
    });
    const queries = runQueries();

    const sourceMigration = positionOf(queries, 'editions (slug TEXT)');
    const firstCopy = positionOf(queries, 'INSERT INTO "pr_27"."');
    const lastCopy = lastPositionOf(queries, 'INSERT INTO "pr_27"."');
    const branchMigration = positionOf(queries, 'UPDATE editions');
    expect(sourceMigration).toBeGreaterThan(-1);
    expect(firstCopy).toBeGreaterThan(sourceMigration);
    expect(branchMigration).toBeGreaterThan(lastCopy);
    expect(state.appliedMigrations).toStrictEqual(new Set(['0001_init.sql', '0002_branch.sql']));

    const joined = queries.join('\n');
    expect(positionOf(queries, 'INSERT INTO "pr_27"."admin_credentials"')).toBeGreaterThan(
      positionOf(queries, 'DELETE FROM "pr_27"."admin_credentials"'),
    );
    expect(joined).not.toMatch(/DELETE FROM "pr_27"\."(editions|runners)"/);
    expect(joined).not.toMatch(/DELETE FROM "prod"\./);
    expect(joined).toMatch(/INSERT INTO "pr_27"\."editions"/);
    expect(joined).not.toMatch(/INSERT INTO "pr_27"\."admin_sessions"/);
    expect(joined).toMatch(/SELECT "edition_slug", "slug", "display_name", NULL AS "photo_key"/);
    expect(joined).not.toMatch(/INSERT INTO "pr_27"\."_migrations" \(/);
    expect(joined).not.toMatch(/LIKE "prod"/);
  });

  it('names on the wide event every migration it applied, before the copy and after it', async () => {
    const readEvents = captureWideEvents();
    state.existingSchemas.add('prod');
    state.sourceAppliedMigrations.set('prod', ['0001_init.sql', '0002_family.sql']);

    await handler({
      RequestType: 'Create',
      ResourceProperties: {
        ...baseProps,
        schemaName: 'pr_27',
        migrations: [
          { name: '0001_init.sql', sql: 'CREATE TABLE editions (slug TEXT);' },
          { name: '0002_family.sql', sql: 'ALTER TABLE editions ADD COLUMN family text;' },
          { name: '0003_branch.sql', sql: 'UPDATE editions SET slug = lower(slug);' },
        ],
        cloneFromSchema: { sourceSchemaName: 'prod' },
      },
    });

    expect(readEvents()).toMatchObject([
      {
        'migration.cloned_from': 'prod',
        'migration.applied': ['0001_init.sql', '0002_family.sql', '0003_branch.sql'],
      },
    ]);
  });

  it('gives a rebased preview the migration production ran since, before copying rows', async () => {
    state.existingSchemas.add('prod');
    state.existingSchemas.add('pr_49');
    state.sourceAppliedMigrations.set('prod', ['0001_init.sql', '0002_family.sql']);
    state.appliedMigrations.add('0001_init.sql');
    state.tablesPerSchema.set('prod', ['_migrations', 'instrument']);
    state.columnsPerTable.set('prod.instrument', ['id', 'is_harmonic', 'family']);
    state.columnsPerTable.set('pr_49.instrument', ['id', 'is_harmonic', 'family']);

    await handler({
      RequestType: 'Update',
      ResourceProperties: {
        ...baseProps,
        schemaName: 'pr_49',
        migrations: [
          { name: '0001_init.sql', sql: 'CREATE TABLE instrument (id TEXT);' },
          {
            name: '0002_family.sql',
            sql: 'CREATE INDEX ASYNC instrument_family_idx ON instrument (family);',
          },
          { name: '0003_branch.sql', sql: 'ALTER TABLE instrument ADD COLUMN notes text;' },
        ],
        cloneFromSchema: { sourceSchemaName: 'prod' },
      },
    });
    const queries = runQueries();

    const productionIndex = positionOf(queries, 'instrument_family_idx');
    const copy = positionOf(queries, 'INSERT INTO "pr_49"."instrument"');
    const branchMigration = positionOf(queries, 'notes text');
    expect(productionIndex).toBeGreaterThan(-1);
    expect(copy).toBeGreaterThan(productionIndex);
    expect(branchMigration).toBeGreaterThan(copy);
    expect(positionOf(queries, 'instrument (id TEXT)')).toBe(-1);
    expect(queries[copy]).toContain('("id", "is_harmonic", "family")');
  });

  it('copies only the columns and tables the branch migrations created', async () => {
    state.existingSchemas.add('prod');
    state.sourceAppliedMigrations.set('prod', ['0001_init.sql', '0002_from_main.sql']);
    state.tablesPerSchema.set('prod', ['_migrations', 'instrument', 'setlist']);
    state.columnsPerTable.set('prod.instrument', ['id', 'is_harmonic', 'family']);
    state.columnsPerTable.set('prod.setlist', ['id']);
    state.columnsPerTable.set('pr_50.instrument', ['id', 'is_harmonic']);

    await handler({
      RequestType: 'Create',
      ResourceProperties: {
        ...baseProps,
        schemaName: 'pr_50',
        migrations: [{ name: '0001_init.sql', sql: 'CREATE TABLE instrument (id TEXT);' }],
        cloneFromSchema: { sourceSchemaName: 'prod' },
      },
    });
    const queries = runQueries();

    const copy = queries.find((query) => query.includes('INSERT INTO "pr_50"."instrument"'));
    expect(copy).toContain('("id", "is_harmonic") SELECT "id", "is_harmonic" FROM');
    expect(positionOf(queries, '"pr_50"."setlist"')).toBe(-1);
    expect(positionOf(queries, 'ADD COLUMN')).toBe(-1);
    expect(state.appliedMigrations).toStrictEqual(new Set(['0001_init.sql']));
  });

  it('skips the clone step when the source schema does not exist (first-ever deploy of an app)', async () => {
    await handler({
      RequestType: 'Create',
      ResourceProperties: {
        ...baseProps,
        schemaName: 'pr_27',
        cloneFromSchema: { sourceSchemaName: 'prod' },
      },
    });
    const queries = runQueries().join('\n');
    expect(queries).toMatch(/CREATE SCHEMA IF NOT EXISTS "pr_27"/);
    expect(queries).not.toMatch(/"prod"/);
    expect(state.appliedMigrations.has('0001_init.sql')).toBe(true);
    expect(state.appliedMigrations.has('0002_more.sql')).toBe(true);
  });

  it('skips the clone when source equals target (the prod stack itself would otherwise self-clone)', async () => {
    state.existingSchemas.add('prod');
    state.tablesPerSchema.set('prod', ['editions']);
    state.columnsPerTable.set('prod.editions', ['slug']);
    await handler({
      RequestType: 'Create',
      ResourceProperties: {
        ...baseProps,
        schemaName: 'prod',
        cloneFromSchema: { sourceSchemaName: 'prod' },
      },
    });
    const queries = runQueries().join('\n');
    expect(queries).not.toMatch(/information_schema\.schemata/);
    expect(queries).not.toMatch(/SELECT .+ FROM "prod"\.".+"/);
  });

  const inspirationsAndSketches = {
    name: '0026_inspirations_and_sketches.sql',
    sql: [
      'CREATE TABLE IF NOT EXISTS "sketch_lane" ("id" uuid PRIMARY KEY NOT NULL, "song_id" uuid NOT NULL);',
      'CREATE TABLE IF NOT EXISTS "sketch_clip" ("id" uuid PRIMARY KEY NOT NULL, "lane_id" uuid NOT NULL);',
      'CREATE INDEX IF NOT EXISTS "sketch_lane_song_idx" ON "sketch_lane" ("song_id");',
      'CREATE INDEX IF NOT EXISTS "sketch_clip_lane_idx" ON "sketch_clip" ("lane_id");',
    ].join('\n--> statement-breakpoint\n'),
  };
  const compositions = {
    name: '0027_compositions.sql',
    sql: [
      'CREATE TABLE IF NOT EXISTS "composition" ("id" uuid PRIMARY KEY NOT NULL, "song_id" uuid);',
      'CREATE INDEX IF NOT EXISTS "composition_song_idx" ON "composition" ("song_id");',
      '-- DSQL refuses DROP COLUMN, so the table is dropped and created again.\nDROP TABLE IF EXISTS "sketch_lane";',
      'CREATE TABLE IF NOT EXISTS "sketch_lane" ("id" uuid PRIMARY KEY NOT NULL, "composition_id" uuid NOT NULL);',
      'CREATE INDEX IF NOT EXISTS "sketch_lane_composition_idx" ON "sketch_lane" ("composition_id");',
      'DELETE FROM "sketch_clip";',
    ].join('\n--> statement-breakpoint\n'),
  };

  it('replays 0026 then 0027 into a fresh preview by settling the sketch_lane build before the drop', async () => {
    state.existingSchemas.add('prod');
    state.sourceAppliedMigrations.set('prod', [inspirationsAndSketches.name, compositions.name]);
    await handler({
      RequestType: 'Create',
      ResourceProperties: {
        ...baseProps,
        schemaName: 'pragma_pr_436',
        migrations: [inspirationsAndSketches, compositions],
        cloneFromSchema: { sourceSchemaName: 'prod' },
      },
    });
    const queries = runQueries();
    const drop = positionOf(queries, 'DROP TABLE IF EXISTS "sketch_lane"');
    const recordings = state.unsafeCalls.flatMap((call, position) =>
      call.query.includes('INSERT INTO') ? [{ position, name: call.params?.[0] }] : [],
    );
    expect(drop).toBeGreaterThan(-1);
    expect(
      state.unsafeCalls.find((call) => call.query.includes('FROM sys.jobs WHERE job_id'))?.params,
    ).toEqual(['job-sketch_lane_song_idx']);
    expect(recordings[0]?.name).toBe(inspirationsAndSketches.name);
    expect(recordings[0]?.position).toBeLessThan(drop);
    expect(positionOf(queries, '"sketch_lane_composition_idx"')).toBeGreaterThan(drop);
    expect(
      state.unsafeCalls
        .filter((call) => call.query.includes('FROM sys.jobs WHERE job_id'))
        .map((call) => call.params?.[0]),
    ).toEqual([
      'job-sketch_lane_song_idx',
      'job-sketch_clip_lane_idx',
      'job-composition_song_idx',
      'job-sketch_lane_composition_idx',
    ]);
    expect(recordings.map((recording) => recording.name)).toEqual([
      inspirationsAndSketches.name,
      compositions.name,
    ]);
  });

  it('names the migration and the statement that failed, which CloudFormation and the CI log keep after the rollback deletes the log group', async () => {
    state.rejectOnceWhen = {
      fragment: 'DELETE FROM "sketch_clip"',
      error: new Error('column "song_id" does not exist'),
    };
    await expect(
      handler({
        RequestType: 'Create',
        ResourceProperties: {
          ...baseProps,
          schemaName: 'pragma_pr_436',
          migrations: [inspirationsAndSketches, compositions],
        },
      }),
    ).rejects.toThrow(
      /^\d{4}_\w+\.sql: column "song_id" does not exist \[statement: DELETE FROM "sketch_clip"/,
    );
  });

  it('repeats only the statement that lost a race, so two previews built at once both finish', async () => {
    state.existingSchemas.add('prod');
    state.sourceAppliedMigrations.set('prod', [inspirationsAndSketches.name, compositions.name]);
    state.rejectOnceWhen = {
      fragment: 'DELETE FROM "sketch_clip"',
      error: Object.assign(new Error('schema has been updated by another transaction'), {
        code: 'OC001',
      }),
    };
    vi.useFakeTimers();
    try {
      const provisioning = handler({
        RequestType: 'Create',
        ResourceProperties: {
          ...baseProps,
          schemaName: 'pragma_pr_436',
          migrations: [inspirationsAndSketches, compositions],
          cloneFromSchema: { sourceSchemaName: 'prod' },
        },
      });
      await vi.runAllTimersAsync();
      await provisioning;
    } finally {
      vi.useRealTimers();
    }
    expect(countOf('DELETE FROM "sketch_clip"')).toBe(2);
    expect(countOf('DROP SCHEMA')).toBe(1);
    expect(countOf('DROP TABLE IF EXISTS "sketch_lane"')).toBe(1);
    expect(state.appliedMigrations.has(compositions.name)).toBe(true);
  });

  describe('the schema a failed Create left behind', () => {
    const previewOfPullRequest436 = {
      ...baseProps,
      schemaName: 'pr_436',
      migrations: [inspirationsAndSketches, compositions],
      cloneFromSchema: { sourceSchemaName: 'prod' },
    };

    function leaveAHalfBuiltSchemaAsPullRequest436Did(): void {
      state.existingSchemas.add('prod');
      state.existingSchemas.add('pr_436');
      state.sourceAppliedMigrations.set('prod', [inspirationsAndSketches.name, compositions.name]);
      state.leftoverColumns.set('pr_436.sketch_lane', ['id', 'composition_id']);
    }

    it('drops the leftover before building the preview from empty, so the replayed 0026 finds song_id', async () => {
      leaveAHalfBuiltSchemaAsPullRequest436Did();

      await handler({ RequestType: 'Create', ResourceProperties: previewOfPullRequest436 });

      const queries = runQueries();
      expect(queries.filter((query) => query.includes('DROP SCHEMA'))).toStrictEqual([
        'DROP SCHEMA IF EXISTS "pr_436" CASCADE',
      ]);
      expect(positionOf(queries, 'DROP SCHEMA IF EXISTS "pr_436"')).toBeLessThan(
        positionOf(queries, 'CREATE SCHEMA IF NOT EXISTS "pr_436"'),
      );
      expect(state.appliedMigrations).toStrictEqual(
        new Set([inspirationsAndSketches.name, compositions.name]),
      );
    });

    it('settles the builds the failed Create left running before it drops their schema', async () => {
      leaveAHalfBuiltSchemaAsPullRequest436Did();
      state.buildingIndexes.set('job-left-running', {
        schemaName: 'pr_436',
        indexName: 'sketch_lane_composition_idx',
        tableName: 'sketch_lane',
        columnName: 'composition_id',
      });

      await handler({ RequestType: 'Create', ResourceProperties: previewOfPullRequest436 });

      const leftoverPoll = state.unsafeCalls.findIndex(
        (call) =>
          call.query.includes('FROM sys.jobs WHERE job_id') &&
          call.params?.[0] === 'job-left-running',
      );
      expect(leftoverPoll).toBeGreaterThan(-1);
      expect(leftoverPoll).toBeLessThan(positionOf(runQueries(), 'DROP SCHEMA IF EXISTS "pr_436"'));
    });

    it('never drops on Update, which keeps the rows a standing preview holds', async () => {
      leaveAHalfBuiltSchemaAsPullRequest436Did();
      state.leftoverColumns.clear();

      await handler({
        RequestType: 'Update',
        PhysicalResourceId: 'dsql-schema:pr_436',
        ResourceProperties: previewOfPullRequest436,
        OldResourceProperties: previewOfPullRequest436,
      });

      expect(runQueries().some((query) => query.includes('DROP SCHEMA'))).toBe(false);
    });

    it('drops the leftover of a preview that clones nothing, as banana-rush and skull-king previews do', async () => {
      state.existingSchemas.add('pr_88');
      state.leftoverColumns.set('pr_88.sketch_lane', ['id', 'composition_id']);

      await handler({
        RequestType: 'Create',
        ResourceProperties: {
          ...baseProps,
          schemaName: 'pr_88',
          migrations: [inspirationsAndSketches, compositions],
        },
      });

      const queries = runQueries();
      expect(queries.filter((query) => query.includes('DROP SCHEMA'))).toStrictEqual([
        'DROP SCHEMA IF EXISTS "pr_88" CASCADE',
      ]);
      expect(positionOf(queries, 'DROP SCHEMA IF EXISTS "pr_88"')).toBeLessThan(
        positionOf(queries, 'CREATE SCHEMA IF NOT EXISTS "pr_88"'),
      );
      expect(state.appliedMigrations).toStrictEqual(
        new Set([inspirationsAndSketches.name, compositions.name]),
      );
    });

    it('never drops the production schema, even if a clone source were set on it', async () => {
      await handler({
        RequestType: 'Create',
        ResourceProperties: {
          ...baseProps,
          schemaName: 'prod',
          cloneFromSchema: { sourceSchemaName: 'pr_436' },
        },
      });

      expect(runQueries().some((query) => query.includes('DROP SCHEMA'))).toBe(false);
    });
  });
});
