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
import { readFailedMigration } from './failed-statement.utils.js';
import { computeIndexBuildDeadline } from './index-build-jobs.utils.js';
import { settleInFlightIndexBuilds } from './index-build-wait.js';
import { shouldDropLeftoverBeforeCreate } from './leftover-schema.utils.js';
import { selectAppliedMigrations } from './pending-migrations.utils.js';
import { hasSchema, listColumns, listTablesInSchema } from './schema-catalogue.js';
import { connect, type SchemaConnection } from './schema-connection.js';
import { runInWideEvent } from '../wide-event/wide-event.js';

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

const CONNECTION_CLOSE_TIMEOUT_SECONDS = 5;
const SERVICE_NAME = 'migration-runner';
const NO_MIGRATION: readonly string[] = [];

async function ensureSchema(sql: SchemaConnection, schemaName: string): Promise<void> {
  await sql.unsafe(`CREATE SCHEMA IF NOT EXISTS "${schemaName}"`);
  await sql.unsafe(`
    CREATE TABLE IF NOT EXISTS "${schemaName}"._migrations (
      name TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
}

async function copySourceRows(
  sql: SchemaConnection,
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
  sql: SchemaConnection,
  props: ResourceProps,
  config: CloneFromSchemaProps,
  indexBuildDeadline: number,
): Promise<readonly string[]> {
  if (config.sourceSchemaName === props.schemaName) return NO_MIGRATION;
  if (!(await hasSchema(sql, config.sourceSchemaName))) return NO_MIGRATION;
  const sourceAppliedNames = await readAppliedMigrationNames(sql, config.sourceSchemaName);
  const appliedNames = await applyMigrations(
    sql,
    props.schemaName,
    selectAppliedMigrations(props.migrations, sourceAppliedNames),
    indexBuildDeadline,
  );
  await copySourceRows(sql, props.schemaName, config);
  return appliedNames;
}

async function dropSchema(sql: SchemaConnection, schemaName: string): Promise<void> {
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

async function readRoleState(sql: SchemaConnection, roleName: string): Promise<RoleState> {
  const present = await sql.unsafe<{ present: number }[]>(buildRoleExistsQuery(roleName));
  if (present.length === 0) return { roleExists: false, mappedArns: [] };
  const mappings = await sql.unsafe<RoleMappingRow[]>(buildRoleMappingsQuery(roleName));
  return { roleExists: true, mappedArns: selectMappedArns(mappings, roleName) };
}

async function runEach(sql: SchemaConnection, statements: readonly string[]): Promise<void> {
  for (const statement of statements) {
    await sql.unsafe(statement);
  }
}

async function provisionRole(
  sql: SchemaConnection,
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

async function removeRole(sql: SchemaConnection, roleName: string | undefined): Promise<void> {
  if (roleName === undefined) return;
  const roleState = await readRoleState(sql, roleName);
  await runEach(sql, buildRoleRemovalStatements({ roleName, ...roleState }));
}

async function retireDroppedReader(
  sql: SchemaConnection,
  props: ResourceProps,
  oldProps: ResourceProps | undefined,
): Promise<void> {
  const droppedRoleName = oldProps?.readerRoleName;
  if (droppedRoleName === undefined || props.readerRoleName !== undefined) return;
  const roleState = await readRoleState(sql, droppedRoleName);
  await runEach(sql, buildMappingRetirementStatements({ roleName: droppedRoleName, ...roleState }));
}

async function provisionSchema(
  sql: SchemaConnection,
  props: ResourceProps,
  oldProps: ResourceProps | undefined,
  indexBuildDeadline: number,
): Promise<readonly string[]> {
  await ensureSchema(sql, props.schemaName);
  const namesAppliedBeforeCopy =
    props.cloneFromSchema === undefined
      ? NO_MIGRATION
      : await migrateFromSource(sql, props, props.cloneFromSchema, indexBuildDeadline);
  const namesAppliedAfterCopy = await applyMigrations(
    sql,
    props.schemaName,
    props.migrations,
    indexBuildDeadline,
  );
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
  return [...namesAppliedBeforeCopy, ...namesAppliedAfterCopy];
}

async function dropLeftoverOfFailedCreate(
  sql: SchemaConnection,
  props: ResourceProps,
  indexBuildDeadline: number,
): Promise<void> {
  if (!shouldDropLeftoverBeforeCreate(props.schemaName)) return;
  await settleInFlightIndexBuilds(sql, props.schemaName, indexBuildDeadline);
  await dropSchema(sql, props.schemaName);
}

async function createSchema(
  sql: SchemaConnection,
  props: ResourceProps,
  indexBuildDeadline: number,
): Promise<readonly string[]> {
  await dropLeftoverOfFailedCreate(sql, props, indexBuildDeadline);
  return await provisionSchema(sql, props, undefined, indexBuildDeadline);
}

async function deprovisionSchema(
  sql: SchemaConnection,
  props: ResourceProps,
): Promise<readonly string[]> {
  await dropSchema(sql, props.schemaName);
  await removeRole(sql, props.apiRoleName);
  await removeRole(sql, props.readerRoleName);
  return NO_MIGRATION;
}

async function applyResourceChange(event: CfnEvent): Promise<readonly string[]> {
  const props = event.ResourceProperties;
  const indexBuildDeadline = computeIndexBuildDeadline(Date.now());

  const applyByRequestType = {
    Create: async (sql: SchemaConnection) => createSchema(sql, props, indexBuildDeadline),
    Update: async (sql: SchemaConnection) =>
      provisionSchema(sql, props, event.OldResourceProperties, indexBuildDeadline),
    Delete: async (sql: SchemaConnection) => deprovisionSchema(sql, props),
  } as const;

  const sql = await connect(props.clusterEndpoint, props.region);
  try {
    return await applyByRequestType[event.RequestType](sql);
  } finally {
    await sql.end({ timeout: CONNECTION_CLOSE_TIMEOUT_SECONDS });
  }
}

/**
 * @Blueprint custom-resource-handler
 * @BlueprintName Custom Resource Handler
 * @BlueprintUsage Use for the Lambda behind a CloudFormation custom resource.
 * @BlueprintDescription Dispatches on `RequestType` through a frozen record of the three CloudFormation events rather than a switch, so a missing branch is a type error instead of a deploy that hangs waiting for a response. Create and Update deliberately map to the same idempotent provisioning function, except that a Create of any schema but production first drops what a failed Create left, because CDK's provider framework skips the Delete of a resource whose Create failed. The connection is opened once, the dispatched work runs inside `try`, and `sql.end()` runs in `finally` so a failed migration still closes its connection instead of holding the cluster's slot until the Lambda times out. The returned `PhysicalResourceId` falls back to a value derived from the schema name, and is otherwise passed straight through, because changing it tells CloudFormation to delete the old resource.
 */
export async function handler(event: CfnEvent): Promise<CfnResponse> {
  const { schemaName, migrations, cloneFromSchema } = event.ResourceProperties;
  return await runInWideEvent(SERVICE_NAME, async (addWideEventFields) => {
    addWideEventFields({
      'cloudformation.request_type': event.RequestType,
      'migration.schema': schemaName,
      'migration.cloned_from': cloneFromSchema?.sourceSchemaName,
      'migration.declared': migrations.length,
    });
    try {
      addWideEventFields({ 'migration.applied': await applyResourceChange(event) });
    } catch (error) {
      addWideEventFields({ 'migration.failed': readFailedMigration(error) });
      throw error;
    }
    return {
      PhysicalResourceId: event.PhysicalResourceId ?? `dsql-schema:${schemaName}`,
      Data: { SchemaName: schemaName },
    };
  });
}
