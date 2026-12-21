import { DsqlSigner } from '@aws-sdk/dsql-signer';
import postgres from 'postgres';
import { applyMigrations, type Migration, readAppliedMigrationNames } from './apply-migrations.js';
import {
  buildCloneInsertSql,
  buildReplaceBeforeCloneSql,
  isReplacedBeforeClone,
  selectCloneableDataTables,
  selectCommonColumns,
} from './clone-from-schema.utils.js';
import {
  buildMappingRetirementStatements,
  buildRoleExistsQuery,
  buildRoleMappingsQuery,
  buildRoleProvisioningStatements,
  buildRoleRemovalStatements,
  type RoleMappingRow,
  selectMappedArns,
  type TableAccess,
} from './database-role.utils.js';
import { runRetryingConcurrencyConflicts } from './concurrency-retry.js';
import { computeIndexBuildDeadline } from './index-build-jobs.utils.js';
import { settleInFlightIndexBuilds } from './index-build-wait.js';
import { shouldDropLeftoverBeforeCreate } from './leftover-schema.utils.js';
import { selectAppliedMigrations } from './pending-migrations.utils.js';
import { hasSchema, listColumns, listTablesInSchema } from './schema-catalogue.js';

interface CloneFromSchemaProps {
  readonly sourceSchemaName: string;
  readonly tableBlocklist?: readonly string[];
  readonly columnsToNullify?: Readonly<Record<string, readonly string[]>>;
  readonly tablesToReplace?: readonly string[];
}

interface ResourceProps {
  readonly clusterEndpoint: string;
  readonly region: string;
  readonly schemaName: string;
  readonly migrations: readonly Migration[];
  readonly cloneFromSchema?: CloneFromSchemaProps;
  readonly apiRoleName?: string;
  readonly apiPrincipalArns?: readonly string[];
  readonly readerRoleName?: string;
  readonly readerPrincipalArns?: readonly string[];
  readonly readerTableBlocklist?: readonly string[];
}

interface CfnEvent {
  readonly RequestType: 'Create' | 'Update' | 'Delete';
  readonly PhysicalResourceId?: string;
  readonly ResourceProperties: ResourceProps & { readonly ServiceToken: string };
  readonly OldResourceProperties?: ResourceProps;
}

interface CfnResponse {
  readonly PhysicalResourceId: string;
  readonly Data?: Readonly<Record<string, string>>;
}

const PG_USER = 'admin';
const PG_DATABASE = 'postgres';
const PG_PORT = 5432;
const CONNECTION_CLOSE_TIMEOUT_SECONDS = 5;

async function connect(props: ResourceProps): Promise<postgres.Sql> {
  const signer = new DsqlSigner({
    hostname: props.clusterEndpoint,
    region: props.region,
  });
  const token = await signer.getDbConnectAdminAuthToken();
  return postgres({
    host: props.clusterEndpoint,
    port: PG_PORT,
    user: PG_USER,
    password: token,
    database: PG_DATABASE,
    ssl: 'require',
    max: 1,
    prepare: false,
  });
}

async function ensureSchema(sql: postgres.Sql, schemaName: string): Promise<void> {
  await sql.unsafe(`CREATE SCHEMA IF NOT EXISTS "${schemaName}"`);
  await sql.unsafe(`
    CREATE TABLE IF NOT EXISTS "${schemaName}"._migrations (
      name TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
}

async function copySourceRows(
  sql: postgres.Sql,
  targetSchemaName: string,
  config: CloneFromSchemaProps,
): Promise<void> {
  const blocklist = config.tableBlocklist ?? [];
  const nullifyMap = config.columnsToNullify ?? {};
  const tablesToReplace = config.tablesToReplace ?? [];
  const sourceTables = await listTablesInSchema(sql, config.sourceSchemaName);
  for (const table of selectCloneableDataTables(sourceTables, blocklist)) {
    const columns = selectCommonColumns(
      await listColumns(sql, config.sourceSchemaName, table),
      await listColumns(sql, targetSchemaName, table),
    );
    if (columns.length === 0) continue;
    const isReplaced = isReplacedBeforeClone(table, tablesToReplace);
    if (isReplaced) {
      await sql.unsafe(buildReplaceBeforeCloneSql(targetSchemaName, table));
    }
    await sql.unsafe(
      buildCloneInsertSql(
        config.sourceSchemaName,
        targetSchemaName,
        table,
        columns,
        nullifyMap[table] ?? [],
      ),
    );
  }
}

async function migrateFromSource(
  sql: postgres.Sql,
  props: ResourceProps,
  config: CloneFromSchemaProps,
  indexBuildDeadline: number,
): Promise<void> {
  if (config.sourceSchemaName === props.schemaName) return;
  if (!(await hasSchema(sql, config.sourceSchemaName))) return;
  const sourceAppliedNames = await readAppliedMigrationNames(sql, config.sourceSchemaName);
  await applyMigrations(
    sql,
    props.schemaName,
    selectAppliedMigrations(props.migrations, sourceAppliedNames),
    indexBuildDeadline,
  );
  await copySourceRows(sql, props.schemaName, config);
}

async function dropSchema(sql: postgres.Sql, schemaName: string): Promise<void> {
  for (const tableName of await listTablesInSchema(sql, schemaName)) {
    await sql.unsafe(`DROP TABLE IF EXISTS "${schemaName}"."${tableName}"`);
  }
  await sql.unsafe(`DROP SCHEMA IF EXISTS "${schemaName}" CASCADE`);
}

interface RoleState {
  readonly roleExists: boolean;
  readonly mappedArns: readonly string[];
}

interface RoleGrant {
  readonly roleName: string | undefined;
  readonly principalArns: readonly string[] | undefined;
  readonly tableAccess: TableAccess;
  readonly tableBlocklist?: readonly string[];
}

async function readRoleState(sql: postgres.Sql, roleName: string): Promise<RoleState> {
  const present = await sql.unsafe<{ present: number }[]>(buildRoleExistsQuery(roleName));
  if (present.length === 0) return { roleExists: false, mappedArns: [] };
  const mappings = await sql.unsafe<RoleMappingRow[]>(buildRoleMappingsQuery(roleName));
  return { roleExists: true, mappedArns: selectMappedArns(mappings, roleName) };
}

async function runEach(sql: postgres.Sql, statements: readonly string[]): Promise<void> {
  for (const statement of statements) {
    await sql.unsafe(statement);
  }
}

async function provisionRole(
  sql: postgres.Sql,
  schemaName: string,
  grant: RoleGrant,
): Promise<void> {
  if (grant.roleName === undefined) return;
  const roleState = await readRoleState(sql, grant.roleName);
  const tableScope =
    grant.tableBlocklist === undefined
      ? undefined
      : {
          tableNames: await listTablesInSchema(sql, schemaName),
          tableBlocklist: grant.tableBlocklist,
        };
  await runEach(
    sql,
    buildRoleProvisioningStatements({
      schemaName,
      roleName: grant.roleName,
      tableAccess: grant.tableAccess,
      principalArns: grant.principalArns ?? [],
      ...roleState,
      ...(tableScope === undefined ? {} : { tableScope }),
    }),
  );
}

async function removeRole(sql: postgres.Sql, roleName: string | undefined): Promise<void> {
  if (roleName === undefined) return;
  const roleState = await readRoleState(sql, roleName);
  await runEach(sql, buildRoleRemovalStatements({ roleName, ...roleState }));
}

async function retireDroppedReader(
  sql: postgres.Sql,
  props: ResourceProps,
  oldProps: ResourceProps | undefined,
): Promise<void> {
  const droppedRoleName = oldProps?.readerRoleName;
  if (droppedRoleName === undefined || props.readerRoleName !== undefined) return;
  const roleState = await readRoleState(sql, droppedRoleName);
  await runEach(sql, buildMappingRetirementStatements({ roleName: droppedRoleName, ...roleState }));
}

async function provisionSchema(
  sql: postgres.Sql,
  props: ResourceProps,
  oldProps: ResourceProps | undefined,
  indexBuildDeadline: number,
): Promise<void> {
  await ensureSchema(sql, props.schemaName);
  if (props.cloneFromSchema !== undefined) {
    await migrateFromSource(sql, props, props.cloneFromSchema, indexBuildDeadline);
  }
  await applyMigrations(sql, props.schemaName, props.migrations, indexBuildDeadline);
  await provisionRole(sql, props.schemaName, {
    roleName: props.apiRoleName,
    principalArns: props.apiPrincipalArns,
    tableAccess: 'read-write',
  });
  await provisionRole(sql, props.schemaName, {
    roleName: props.readerRoleName,
    principalArns: props.readerPrincipalArns,
    tableAccess: 'read-only',
    ...(props.readerTableBlocklist === undefined
      ? {}
      : { tableBlocklist: props.readerTableBlocklist }),
  });
  await retireDroppedReader(sql, props, oldProps);
}

async function dropLeftoverOfFailedCreate(
  sql: postgres.Sql,
  props: ResourceProps,
  indexBuildDeadline: number,
): Promise<void> {
  if (!shouldDropLeftoverBeforeCreate(props.schemaName)) return;
  await settleInFlightIndexBuilds(sql, props.schemaName, indexBuildDeadline);
  await dropSchema(sql, props.schemaName);
}

async function createSchema(
  sql: postgres.Sql,
  props: ResourceProps,
  indexBuildDeadline: number,
): Promise<void> {
  await dropLeftoverOfFailedCreate(sql, props, indexBuildDeadline);
  await provisionSchema(sql, props, undefined, indexBuildDeadline);
}

async function deprovisionSchema(sql: postgres.Sql, props: ResourceProps): Promise<void> {
  await dropSchema(sql, props.schemaName);
  await removeRole(sql, props.apiRoleName);
  await removeRole(sql, props.readerRoleName);
}

/**
 * @Blueprint custom-resource-handler
 * @BlueprintName Custom Resource Handler
 * @BlueprintUsage Use for the Lambda behind a CloudFormation custom resource.
 * @BlueprintDescription Dispatches on `RequestType` through a frozen record of the three CloudFormation events rather than a switch, so a missing branch is a type error instead of a deploy that hangs waiting for a response. Create and Update deliberately map to the same idempotent provisioning function, except that a Create of any schema but production first drops what a failed Create left, because CDK's provider framework skips the Delete of a resource whose Create failed. The connection is opened once, the dispatched work runs inside `try`, and `sql.end()` runs in `finally` so a failed migration still closes its connection instead of holding the cluster's slot until the Lambda times out. The returned `PhysicalResourceId` falls back to a value derived from the schema name, and is otherwise passed straight through, because changing it tells CloudFormation to delete the old resource.
 */
export async function handler(event: CfnEvent): Promise<CfnResponse> {
  const props = event.ResourceProperties;
  const physicalId = event.PhysicalResourceId ?? `dsql-schema:${props.schemaName}`;
  const indexBuildDeadline = computeIndexBuildDeadline(Date.now());

  const applyByRequestType = {
    Create: async (sql: postgres.Sql) => createSchema(sql, props, indexBuildDeadline),
    Update: async (sql: postgres.Sql) =>
      provisionSchema(sql, props, event.OldResourceProperties, indexBuildDeadline),
    Delete: async (sql: postgres.Sql) => deprovisionSchema(sql, props),
  } as const;

  const sql = await connect(props);
  try {
    await runRetryingConcurrencyConflicts(async () => applyByRequestType[event.RequestType](sql));
  } finally {
    await sql.end({ timeout: CONNECTION_CLOSE_TIMEOUT_SECONDS });
  }

  return {
    PhysicalResourceId: physicalId,
    Data: { SchemaName: props.schemaName },
  };
}
