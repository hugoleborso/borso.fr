import { DsqlSigner } from '@aws-sdk/dsql-signer';
import postgres from 'postgres';
import { type AddWideEventFields, runInWideEvent } from '../wide-event/wide-event.js';
import {
  buildReadOnlySessionCommands,
  decideReadOnlyQuery,
  decideTableAccess,
  type QueryRefusal,
  ROW_CAP,
} from './read-only-query.utils.js';

const PG_DATABASE = 'postgres';
const PG_PORT = 5432;
const CONNECTION_CLOSE_TIMEOUT_SECONDS = 5;
const BLOCKLIST_SEPARATOR = ',';
const SERVICE_NAME = 'agent-reader';

export const ENDPOINT_VARIABLE = 'DSQL_ENDPOINT';
export const SCHEMA_VARIABLE = 'DSQL_SCHEMA';
export const ROLE_VARIABLE = 'DSQL_ROLE';
export const BLOCKLIST_VARIABLE = 'READER_TABLE_BLOCKLIST';
export const REGION_VARIABLE = 'AWS_REGION';

const MISSING_QUERY_REFUSAL: QueryRefusal = {
  accepted: false,
  code: 'query-missing',
  reason: 'the request carries no "query" string.',
};

export interface AgentReadEvent {
  readonly query?: unknown;
}

export type AgentReadResult =
  | {
      readonly rows: readonly unknown[];
      readonly rowCount: number;
      readonly capped: boolean;
      readonly schema: string;
      readonly role: string;
    }
  | { readonly refused: string };

function requireEnvironment(name: string): string {
  const value = process.env[name];
  if (value === undefined || value === '') {
    throw new Error(`agent-reader: ${name} is not set on the function.`);
  }
  return value;
}

function readBlocklist(): string[] {
  const raw = process.env[BLOCKLIST_VARIABLE] ?? '';
  return raw
    .split(BLOCKLIST_SEPARATOR)
    .map((table) => table.trim())
    .filter((table) => table !== '');
}

async function connectAsReader(schema: string, role: string): Promise<postgres.Sql> {
  const hostname = requireEnvironment(ENDPOINT_VARIABLE);
  const signer = new DsqlSigner({ hostname, region: requireEnvironment(REGION_VARIABLE) });
  const token = await signer.getDbConnectAuthToken();
  return postgres({
    host: hostname,
    port: PG_PORT,
    user: role,
    password: token,
    database: PG_DATABASE,
    ssl: 'require',
    max: 1,
    prepare: false,
    connection: { search_path: schema },
  });
}

async function runInReadOnlyTransaction(
  sql: postgres.Sql,
  statement: string,
): Promise<readonly unknown[]> {
  const [begin, cappedSelect, rollback] = buildReadOnlySessionCommands(statement, ROW_CAP);
  await sql.unsafe(begin);
  try {
    return [...(await sql.unsafe(cappedSelect))];
  } finally {
    await sql.unsafe(rollback);
  }
}

function refuseRead(
  refusal: QueryRefusal,
  addWideEventFields: AddWideEventFields,
): AgentReadResult {
  addWideEventFields({ outcome: 'refused', 'refusal.reason': refusal.code });
  return { refused: refusal.reason };
}

async function answerRead(
  event: AgentReadEvent,
  addWideEventFields: AddWideEventFields,
): Promise<AgentReadResult> {
  if (typeof event.query !== 'string') {
    return refuseRead(MISSING_QUERY_REFUSAL, addWideEventFields);
  }

  const queryDecision = decideReadOnlyQuery(event.query);
  if (!queryDecision.accepted) return refuseRead(queryDecision, addWideEventFields);

  const tableAccess = decideTableAccess(queryDecision.statement, readBlocklist());
  if (!tableAccess.accepted) return refuseRead(tableAccess, addWideEventFields);

  const schema = requireEnvironment(SCHEMA_VARIABLE);
  const role = requireEnvironment(ROLE_VARIABLE);
  addWideEventFields({ 'reader.schema': schema, 'reader.role': role });
  const sql = await connectAsReader(schema, role);
  try {
    const rows = await runInReadOnlyTransaction(sql, tableAccess.statement);
    const isCapped = rows.length === ROW_CAP;
    addWideEventFields({ 'reader.rows': rows.length, 'reader.is_capped': isCapped });
    return { rows, rowCount: rows.length, capped: isCapped, schema, role };
  } finally {
    await sql.end({ timeout: CONNECTION_CLOSE_TIMEOUT_SECONDS });
  }
}

export async function handler(event: AgentReadEvent): Promise<AgentReadResult> {
  return await runInWideEvent(
    SERVICE_NAME,
    async (addWideEventFields) => await answerRead(event, addWideEventFields),
  );
}
