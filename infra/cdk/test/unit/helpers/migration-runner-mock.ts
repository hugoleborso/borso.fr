interface UnsafeCall {
  readonly query: string;
  readonly params?: readonly unknown[];
}

interface BuildingIndex {
  readonly schemaName: string;
  readonly indexName: string;
  readonly tableName: string;
  readonly columnName: string;
}

export const state: {
  unsafeCalls: UnsafeCall[];
  taggedCalls: string[];
  ended: number;
  appliedMigrations: Set<string>;
  sourceAppliedMigrations: Map<string, readonly string[]>;
  rejectNextUnsafe: Error | null;
  existingSchemas: Set<string>;
  tablesPerSchema: Map<string, readonly string[]>;
  columnsPerTable: Map<string, readonly string[]>;
  existingRoles: Set<string>;
  roleMappings: { readonly arn: string; readonly pg_role_name: string }[];
  indexBuildJobIds: Map<string, string | null>;
  indexBuildStatuses: Map<string, { readonly status: string; readonly details: string | null }[]>;
  indexValidity: Map<string, boolean>;
  buildingIndexes: Map<string, BuildingIndex>;
  searchPath: string;
  rejectOnceWhen: { readonly fragment: string; readonly error: Error } | null;
  leftoverColumns: Map<string, readonly string[]>;
} = {
  unsafeCalls: [],
  taggedCalls: [],
  ended: 0,
  appliedMigrations: new Set(),
  sourceAppliedMigrations: new Map(),
  rejectNextUnsafe: null,
  existingSchemas: new Set(),
  tablesPerSchema: new Map(),
  columnsPerTable: new Map(),
  existingRoles: new Set(),
  roleMappings: [],
  indexBuildJobIds: new Map(),
  indexBuildStatuses: new Map(),
  indexValidity: new Map(),
  buildingIndexes: new Map(),
  searchPath: 'public',
  rejectOnceWhen: null,
  leftoverColumns: new Map(),
};

export function resetMigrationRunnerMockState(): void {
  state.unsafeCalls = [];
  state.taggedCalls = [];
  state.ended = 0;
  state.appliedMigrations = new Set();
  state.sourceAppliedMigrations = new Map();
  state.rejectNextUnsafe = null;
  state.existingSchemas = new Set();
  state.tablesPerSchema = new Map();
  state.columnsPerTable = new Map();
  state.existingRoles = new Set();
  state.roleMappings = [];
  state.indexBuildJobIds = new Map();
  state.indexBuildStatuses = new Map();
  state.indexValidity = new Map();
  state.buildingIndexes = new Map();
  state.searchPath = 'public';
  state.rejectOnceWhen = null;
  state.leftoverColumns = new Map();
}

const CREATED_INDEX =
  /CREATE\s+(?:UNIQUE\s+)?INDEX\s+ASYNC\s+(?:IF\s+NOT\s+EXISTS\s+)?"?([A-Za-z0-9_]+)"?/i;
const INDEXED_COLUMN = /\bON\s+"?([A-Za-z0-9_]+)"?\s*\(\s*"?([A-Za-z0-9_]+)"?/i;
const DROPPED_RELATION = /^\s*DROP\s+(TABLE|INDEX)\s+(?:IF\s+EXISTS\s+)?"?([A-Za-z0-9_]+)"?/im;
const LINE_COMMENT = /--[^\n]*/g;
const SETTLED_STATUSES: ReadonlySet<string> = new Set(['completed', 'failed']);

function startIndexBuild(jobId: string, indexName: string, query: string): void {
  const indexed = INDEXED_COLUMN.exec(query);
  state.buildingIndexes.set(jobId, {
    schemaName: state.searchPath,
    indexName,
    tableName: indexed?.[1] ?? '',
    columnName: indexed?.[2] ?? '',
  });
}

function refuseDropOfPendingBuildAsPragmaPr436Saw(query: string): Error | null {
  const dropped = DROPPED_RELATION.exec(query.replace(LINE_COMMENT, ''));
  if (dropped === null) return null;
  const isTable = dropped[1]?.toUpperCase() === 'TABLE';
  const building = [...state.buildingIndexes.values()].find((index) =>
    isTable ? index.tableName === dropped[2] : index.indexName === dropped[2],
  );
  return building === undefined
    ? null
    : new Error(`column "${building.columnName}" does not exist`);
}

const DROPPED_SCHEMA = /^DROP SCHEMA IF EXISTS "([^"]+)"/;

function forgetDroppedSchema(query: string): void {
  const dropped = DROPPED_SCHEMA.exec(query);
  if (dropped === null) return;
  const schemaPrefix = `${dropped[1] ?? ''}.`;
  for (const table of state.leftoverColumns.keys()) {
    if (table.startsWith(schemaPrefix)) state.leftoverColumns.delete(table);
  }
  state.appliedMigrations = new Set();
}

function refuseIndexOnColumnALeftoverLacksAsPragmaPr436Saw(query: string): Error | null {
  if (!CREATED_INDEX.test(query)) return null;
  const indexed = INDEXED_COLUMN.exec(query);
  const leftoverColumns = state.leftoverColumns.get(`${state.searchPath}.${indexed?.[1] ?? ''}`);
  const column = indexed?.[2] ?? '';
  return leftoverColumns === undefined || leftoverColumns.includes(column)
    ? null
    : new Error(`column "${column}" does not exist`);
}

function readJobStatus(
  jobId: string,
): { readonly status: string; readonly details: string | null } | undefined {
  const statuses = state.indexBuildStatuses.get(jobId);
  if (statuses === undefined) return { status: 'completed', details: null };
  return statuses.length > 1 ? statuses.shift() : statuses[0];
}

function answerIndexBuild(query: string, params?: readonly unknown[]): unknown[] | null {
  const created = CREATED_INDEX.exec(query);
  if (created !== null) {
    const indexName = created[1] ?? '';
    const jobId = state.indexBuildJobIds.has(indexName)
      ? state.indexBuildJobIds.get(indexName)
      : `job-${indexName}`;
    if (jobId === null || jobId === undefined) return [];
    startIndexBuild(jobId, indexName, query);
    return [{ job_id: jobId }];
  }
  if (/FROM sys\.jobs WHERE job_id/i.test(query)) {
    const jobId = String(params?.[0]);
    const next = readJobStatus(jobId);
    if (next !== undefined && SETTLED_STATUSES.has(next.status)) {
      state.buildingIndexes.delete(jobId);
    }
    return next === undefined ? [] : [next];
  }
  if (/FROM sys\.jobs$/i.test(query)) {
    return [...state.buildingIndexes].map(([jobId, building]) => ({
      job_id: jobId,
      status: 'processing',
      job_type: 'INDEX_BUILD',
      object_name: `${building.schemaName}.${building.indexName}`,
    }));
  }
  if (/FROM pg_index/i.test(query)) {
    const indexName = String(params?.[1]);
    const isValid = state.indexValidity.get(indexName);
    return isValid === undefined ? [] : [{ is_valid: isValid }];
  }
  return null;
}

export type SqlMock = ((
  strings: TemplateStringsArray,
  ...values: readonly unknown[]
) => Promise<unknown[]>) & {
  unsafe(query: string, params?: readonly unknown[]): Promise<unknown[]>;
  end(opts: { readonly timeout: number }): Promise<void>;
};

function recordTaggedCall(strings: TemplateStringsArray): Promise<unknown[]> {
  state.taggedCalls.push(strings.join('?'));
  return Promise.resolve([]);
}

export function makeSql(): SqlMock {
  return Object.assign(recordTaggedCall, {
    unsafe(query: string, params?: readonly unknown[]) {
      if (state.rejectNextUnsafe !== null) {
        const error = state.rejectNextUnsafe;
        state.rejectNextUnsafe = null;
        return Promise.reject(error);
      }
      state.unsafeCalls.push({ query, ...(params === undefined ? {} : { params }) });
      const conflict = state.rejectOnceWhen;
      if (conflict !== null && query.includes(conflict.fragment)) {
        state.rejectOnceWhen = null;
        return Promise.reject(conflict.error);
      }
      const searchPath = /^SET search_path TO "([^"]+)"/.exec(query);
      if (searchPath !== null) state.searchPath = searchPath[1] ?? 'public';
      forgetDroppedSchema(query);
      const refusedIndex = refuseIndexOnColumnALeftoverLacksAsPragmaPr436Saw(query);
      if (refusedIndex !== null) return Promise.reject(refusedIndex);
      const refusedDrop = refuseDropOfPendingBuildAsPragmaPr436Saw(query);
      if (refusedDrop !== null) return Promise.reject(refusedDrop);
      const indexBuildAnswer = answerIndexBuild(query, params);
      if (indexBuildAnswer !== null) return Promise.resolve(indexBuildAnswer);
      const schemaExistsMatch = /information_schema\.schemata WHERE schema_name = '([^']+)'/i.exec(
        query,
      );
      if (schemaExistsMatch !== null) {
        const probedSchema = schemaExistsMatch[1] ?? '';
        return Promise.resolve(state.existingSchemas.has(probedSchema) ? [{ count: 1 }] : []);
      }
      const roleExistsMatch = /FROM pg_roles WHERE rolname = '([^']+)'/i.exec(query);
      if (roleExistsMatch !== null) {
        const probedRole = roleExistsMatch[1] ?? '';
        return Promise.resolve(state.existingRoles.has(probedRole) ? [{ present: 1 }] : []);
      }
      if (/FROM sys\.iam_pg_role_mappings/i.test(query)) {
        return Promise.resolve(state.roleMappings);
      }
      const listTablesMatch = /information_schema\.tables WHERE table_schema = '([^']+)'/i.exec(
        query,
      );
      if (listTablesMatch !== null) {
        const queriedSchema = listTablesMatch[1] ?? '';
        const tables = state.tablesPerSchema.get(queriedSchema) ?? [];
        return Promise.resolve(tables.map((table_name) => ({ table_name })));
      }
      const listColumnsMatch =
        /information_schema\.columns WHERE table_schema = '([^']+)' AND table_name = '([^']+)'/i.exec(
          query,
        );
      if (listColumnsMatch !== null) {
        const queriedSchema = listColumnsMatch[1] ?? '';
        const queriedTable = listColumnsMatch[2] ?? '';
        const columns = state.columnsPerTable.get(`${queriedSchema}.${queriedTable}`) ?? [];
        return Promise.resolve(columns.map((column_name) => ({ column_name })));
      }
      const appliedMigrationsMatch = /SELECT name FROM "([^"]+)"\._migrations/i.exec(query);
      if (appliedMigrationsMatch !== null) {
        const sourceNames = state.sourceAppliedMigrations.get(appliedMigrationsMatch[1] ?? '');
        const names = sourceNames ?? [...state.appliedMigrations];
        return Promise.resolve(names.map((name) => ({ name })));
      }
      const insertedMigrationName = params?.[0];
      if (query.includes('INSERT INTO') && typeof insertedMigrationName === 'string') {
        state.appliedMigrations.add(insertedMigrationName);
      }
      return Promise.resolve([]);
    },
    end() {
      state.ended++;
      return Promise.resolve();
    },
  });
}

export const baseProps = {
  ServiceToken: 'arn:fake',
  clusterEndpoint: 'cluster.dsql.eu-west-3.on.aws',
  region: 'eu-west-3',
  schemaName: 'test_app',
  migrations: [
    { name: '0001_init.sql', sql: 'CREATE TABLE a (id INT);' },
    { name: '0002_more.sql', sql: 'CREATE TABLE b (id INT);' },
  ],
};
