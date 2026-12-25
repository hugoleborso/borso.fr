import postgres from 'postgres';
import {
  type ElementEncoder,
  encodeNumber,
  encodeWholeNumber,
  parseArrayText,
} from './array-text.core';

const DSQL_PORT = 5432;
const DSQL_DATABASE = 'postgres';

const ARRAY_TYPES = {
  boolean: { bool: 1000 },
  json: { json: 199, jsonb: 3807 },
  number: { int2: 1005, int4: 1007, float4: 1021, float8: 1022, oid: 1028 },
  text: { name: 1003, text: 1009, bpchar: 1014, varchar: 1015, uuid: 2951 },
  wholeNumber: { int8: 1016 },
};

export interface DsqlConnection {
  readonly endpoint: string;
  readonly schemaName: string;
  readonly roleName: string;
}

export type ReadPassword = () => Promise<string>;

function buildArrayType(oids: Readonly<Record<string, number>>, encodeElement: ElementEncoder) {
  return {
    to: 0,
    from: Object.values(oids),
    serialize: String,
    parse: (text: string) => parseArrayText(text, encodeElement),
  };
}

const SHARED_CLIENT_OPTIONS = {
  types: {
    bigint: postgres.BigInt,
    textArray: buildArrayType(ARRAY_TYPES.text, (element) => JSON.stringify(element)),
    numberArray: buildArrayType(ARRAY_TYPES.number, encodeNumber),
    wholeNumberArray: buildArrayType(ARRAY_TYPES.wholeNumber, encodeWholeNumber),
    booleanArray: buildArrayType(ARRAY_TYPES.boolean, (element) => String(element === 't')),
    jsonArray: buildArrayType(ARRAY_TYPES.json, (element) => element),
  },
  fetch_types: false,
};

// @FollowsBlueprint core-decision
export function buildLocalClientOptions() {
  return { ...SHARED_CLIENT_OPTIONS };
}

export function buildDsqlClientOptions(connection: DsqlConnection, readPassword: ReadPassword) {
  return {
    ...SHARED_CLIENT_OPTIONS,
    host: connection.endpoint,
    port: DSQL_PORT,
    database: DSQL_DATABASE,
    user: connection.roleName,
    ssl: 'require' as const,
    password: readPassword,
    connection: { search_path: connection.schemaName },
  };
}
