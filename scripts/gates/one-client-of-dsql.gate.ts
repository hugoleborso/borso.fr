import { parseSync, Visitor } from 'oxc-parser';
import { defineGate, type Finding, judgeFindings } from './runner.core.ts';

const SHARED = 'packages/shared/persistence/database';
const CLIENT = `${SHARED}/database-reader.client.ts`;
const STAND_IN = `${SHARED}/outdated-connections.test-utils.ts`;
const OPENS_ITS_CONNECTION_BY_DESIGN = new Set([
  CLIENT,
  `${SHARED}/local-schema.setup.ts`,
  'infra/cdk/src/internal/agent-reader/index.ts',
  'infra/cdk/src/internal/migration-runner/schema-connection.ts',
]);
const RUNS_IN_NO_LAMBDA = /\.(?:test|fixture)\.tsx?$|\/test\//u;
const DATABASE_DRIVER =
  /^(?:postgres|pg|pg-(?!core)[\w-]+|slonik|kysely|@neondatabase\/.+|@aws-sdk\/dsql-signer|@aws\/.*dsql.*|drizzle-orm\/(?:postgres-js|node-postgres|neon[\w-]*|vercel-postgres|xata-http|pg-proxy|pglite|bun-sql|aws-data-api|prisma)(?:\/.*)?)$/u;
const RAISED_SCHEMA_REFUSAL = /RAISE\s+EXCEPTION[^;]*\(OC001\)/iu;

function readLiteral(node: { readonly type: string } | undefined): string | null {
  if (node?.type !== 'Literal' || !('value' in node)) return null;
  return typeof node.value === 'string' ? node.value : null;
}

function listModulesRun(path: string, source: string): string[] {
  const { program, module } = parseSync(path, source);
  const modules: (string | null)[] = [
    ...module.staticImports
      .filter(({ entries }) => entries.length === 0 || entries.some(({ isType }) => !isType))
      .map(({ moduleRequest }) => moduleRequest.value),
    ...module.staticExports
      .flatMap(({ entries }) => entries)
      .filter(({ isType }) => !isType)
      .map(({ moduleRequest }) => moduleRequest?.value ?? null),
  ];
  new Visitor({
    ImportExpression: ({ source: imported }) => {
      modules.push(readLiteral(imported));
    },
    CallExpression: ({ callee, arguments: [required] }) => {
      if (callee.type === 'Identifier' && callee.name === 'require') {
        modules.push(readLiteral(required));
      }
    },
  }).visit(program);
  return modules.filter((name) => name !== null);
}

function listFindings(at: string, source: string): Finding[] {
  if (RAISED_SCHEMA_REFUSAL.test(source) && at !== STAND_IN) {
    return [{ why: 'raises the schema refusal (OC001) of Aurora DSQL by its own rule' }];
  }
  if (at.endsWith('.sql') || OPENS_ITS_CONNECTION_BY_DESIGN.has(at) || RUNS_IN_NO_LAMBDA.test(at)) {
    return [];
  }
  return [...new Set(listModulesRun(at, source))]
    .filter((name) => DATABASE_DRIVER.test(name))
    .map((name) => ({ why: `loads ${name}, which opens its own connection to the database` }));
}

export const gate = defineGate({
  judgedOn: 'tree',
  scope: /^. (?:apps|packages|infra)\/.*\.(?:[cm]?[jt]sx?|sql)$/u,
  subjects: ({ list }) =>
    list(/^(?:apps|packages|infra)\/.+\.(?:[cm]?[jt]sx?|sql)$/u).map((at) => ({ at })),
  judge: ({ at }, { read }) => judgeFindings(listFindings(at, read(at))),
  advice: `Each connection Aurora DSQL opened before a schema change refuses its next statement once. Reach the database through buildDatabaseReader of ${CLIENT}, which runs a refused statement again on a connection that holds the new schema, and test with changeSchemaUnderEveryConnection and READ_AS_DSQL of ${STAND_IN}.`,
});
