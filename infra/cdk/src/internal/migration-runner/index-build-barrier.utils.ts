import { readIdentifier, SQL_IDENTIFIER } from './index-build-jobs.utils.js';
import { maskComments } from './statement-rewrites.utils.js';

export interface IndexBuild {
  readonly indexName: string;
  readonly tableName: string;
}

export interface DroppedRelations {
  readonly kind: 'table' | 'index';
  readonly names: readonly string[];
}

export interface ScheduledJobRow {
  readonly job_id: string;
  readonly status: string;
  readonly job_type: string;
  readonly object_name: string | null;
}

export interface InFlightIndexBuild {
  readonly jobId: string;
  readonly indexName: string;
}

export const SCHEDULED_JOBS_QUERY = 'SELECT job_id, status, job_type, object_name FROM sys.jobs';
const INDEX_BUILD_JOB_TYPE = 'INDEX_BUILD';
const IN_FLIGHT_STATUSES: ReadonlySet<string> = new Set(['submitted', 'processing']);

const SCHEMA_PREFIX = String.raw`(?:${SQL_IDENTIFIER}\s*\.\s*)?`;
const RELATION_NAME = `${SCHEMA_PREFIX}${SQL_IDENTIFIER}`;
const INDEX_BUILD = new RegExp(
  String.raw`\bCREATE\s+(?:UNIQUE\s+)?INDEX\s+ASYNC\s+(?:IF\s+NOT\s+EXISTS\s+)?(${SQL_IDENTIFIER})\s+ON\s+(?:ONLY\s+)?${SCHEMA_PREFIX}(${SQL_IDENTIFIER})`,
  'i',
);
const DROP_STATEMENT = new RegExp(
  String.raw`\bDROP\s+(TABLE|INDEX)\s+(?:CONCURRENTLY\s+)?(?:IF\s+EXISTS\s+)?(${RELATION_NAME}(?:\s*,\s*${RELATION_NAME})*)`,
  'i',
);
const LISTED_NAME = new RegExp(`${SCHEMA_PREFIX}(${SQL_IDENTIFIER})`, 'g');

// @FollowsBlueprint utils-pure-module
export function readIndexBuild(statement: string): IndexBuild | null {
  const match = INDEX_BUILD.exec(maskComments(statement));
  if (match === null) return null;
  return {
    indexName: readIdentifier(String(match[1])),
    tableName: readIdentifier(String(match[2])),
  };
}

export function readDroppedRelations(statement: string): DroppedRelations | null {
  const match = DROP_STATEMENT.exec(maskComments(statement));
  if (match === null) return null;
  return {
    kind: String(match[1]).toLowerCase() === 'table' ? 'table' : 'index',
    names: [...String(match[2]).matchAll(LISTED_NAME)].map((listed) =>
      readIdentifier(String(listed[1])),
    ),
  };
}

export function selectInFlightIndexBuilds(
  rows: readonly ScheduledJobRow[],
  schemaName: string,
): readonly InFlightIndexBuild[] {
  const schemaPrefix = `${schemaName}.`;
  return rows
    .filter(
      (row) =>
        row.job_type === INDEX_BUILD_JOB_TYPE &&
        IN_FLIGHT_STATUSES.has(row.status) &&
        row.object_name?.startsWith(schemaPrefix) === true,
    )
    .map((row) => ({
      jobId: row.job_id,
      indexName: String(row.object_name).slice(schemaPrefix.length),
    }));
}

export function isDropOfPendingBuild(
  statement: string,
  unsettledStatements: readonly string[],
): boolean {
  const dropped = readDroppedRelations(statement);
  if (dropped === null) return false;
  return unsettledStatements
    .map(readIndexBuild)
    .some(
      (build) =>
        build !== null &&
        dropped.names.includes(dropped.kind === 'table' ? build.tableName : build.indexName),
    );
}
