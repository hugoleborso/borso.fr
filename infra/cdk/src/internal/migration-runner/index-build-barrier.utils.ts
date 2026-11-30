import { readIdentifier, SQL_IDENTIFIER } from './index-build-jobs.utils.js';
import { maskLineComments } from './statement-rewrites.utils.js';

export interface IndexBuild {
  readonly indexName: string;
  readonly tableName: string;
}

export interface DroppedRelations {
  readonly kind: 'table' | 'index';
  readonly names: readonly string[];
}

const SCHEMA_PREFIX = String.raw`(?:${SQL_IDENTIFIER}\s*\.\s*)?`;
const RELATION_NAME = `${SCHEMA_PREFIX}${SQL_IDENTIFIER}`;
const INDEX_BUILD = new RegExp(
  String.raw`\bCREATE\s+(?:UNIQUE\s+)?INDEX\s+ASYNC\s+(?:IF\s+NOT\s+EXISTS\s+)?(${SQL_IDENTIFIER})\s+ON\s+(?:ONLY\s+)?${SCHEMA_PREFIX}(${SQL_IDENTIFIER})`,
  'i',
);
const DROP_STATEMENT = new RegExp(
  String.raw`\bDROP\s+(TABLE|INDEX)\s+(?:IF\s+EXISTS\s+)?(${RELATION_NAME}(?:\s*,\s*${RELATION_NAME})*)`,
  'i',
);
const LISTED_NAME = new RegExp(`${SCHEMA_PREFIX}(${SQL_IDENTIFIER})`, 'g');

// @FollowsBlueprint utils-pure-module
export function readIndexBuild(statement: string): IndexBuild | null {
  const match = INDEX_BUILD.exec(maskLineComments(statement));
  if (match === null) return null;
  return {
    indexName: readIdentifier(String(match[1])),
    tableName: readIdentifier(String(match[2])),
  };
}

export function readDroppedRelations(statement: string): DroppedRelations | null {
  const match = DROP_STATEMENT.exec(maskLineComments(statement));
  if (match === null) return null;
  return {
    kind: String(match[1]).toLowerCase() === 'table' ? 'table' : 'index',
    names: [...String(match[2]).matchAll(LISTED_NAME)].map((listed) =>
      readIdentifier(String(listed[1])),
    ),
  };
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
