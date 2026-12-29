import { defineGate, type Finding, judgeFindings } from './runner.core.ts';

const APPLICATION_SQL = /^apps\/.+\.sql$/u;
const BREAKPOINT = /-->\s*statement-breakpoint/u;
const DATA_DEFINITION = /^\s*(?:CREATE|ALTER|DROP|TRUNCATE|COMMENT)\s/iu;

const REFUSED_FORMS: readonly { readonly form: RegExp; readonly why: string }[] = [
  {
    form: /(?:^|[^A-Za-z0-9_])jsonb(?:[^A-Za-z0-9_]|$)/iu,
    why: 'jsonb is not supported by DSQL, use `text` with JSON.stringify at insert and JSON.parse then a zod validation at read (compat-gaps §1)',
  },
  {
    form: /ALTER\s+COLUMN\s+[^,;]*DROP\s+NOT\s+NULL/iu,
    why: 'ALTER COLUMN ... DROP NOT NULL is rejected by DSQL, a column keeps the nullability of its CREATE TABLE',
  },
  {
    form: /ALTER\s+COLUMN\s+[^,;]*(?:SET|DROP)\s+DEFAULT/iu,
    why: 'ALTER COLUMN ... SET/DROP DEFAULT is rejected by DSQL, a column keeps the default of its CREATE TABLE',
  },
  {
    form: /DROP\s+COLUMN/iu,
    why: 'DROP COLUMN is rejected by DSQL, leave the column in place and stop reading it from the app',
  },
  {
    form: /CREATE\s+(?:UNIQUE\s+)?INDEX\s[^;]*\)\s*WHERE\s/iu,
    why: 'a partial index (CREATE INDEX ... WHERE) is rejected by DSQL, index the whole column and filter in the query (compat-gaps §6)',
  },
  {
    form: /(?:^|[^A-Za-z0-9_])REFERENCES\s+(?:"?[A-Za-z_][A-Za-z0-9_]*"?\.)?"?[A-Za-z_][A-Za-z0-9_]*"?\s*\(/iu,
    why: 'REFERENCES declares a foreign key, which DSQL migrations here do not carry, drop it and keep the relation as an app-level invariant (compat-gaps §2)',
  },
];

function removeComments(sql: string): string {
  return sql.replace(/('[^']*')|--.*$/gmu, '$1');
}

function hasTwoDefinitionsInOneChunk(sql: string): boolean {
  return sql.split(BREAKPOINT).some((chunk) => {
    const statements = removeComments(chunk)
      .replace(/'[^']*'/gu, '')
      .split(';');
    return statements.filter((statement) => DATA_DEFINITION.test(statement)).length > 1;
  });
}

function listMigrationFindings(sql: string): Finding[] {
  const stripped = removeComments(sql);
  return [
    ...REFUSED_FORMS.filter(({ form }) => form.test(stripped)).map(({ why }) => ({ why })),
    ...(hasTwoDefinitionsInOneChunk(sql)
      ? [
          {
            why: 'two DDL statements sit in one chunk between `--> statement-breakpoint` markers, the runner sends a chunk as one transaction and DSQL accepts one DDL statement per transaction, so put a breakpoint after each statement (compat-gaps §3)',
          },
        ]
      : []),
  ];
}

export const gate = defineGate({
  judgedOn: 'tree',
  scope: /^. apps\/.+\.sql$/u,
  subjects: ({ list }) => list(APPLICATION_SQL).map((at) => ({ at })),
  isTouched: ({ at }, { paths }) => paths.has(at),
  subjectAt: (at) => ({ at }),
  judge: ({ at }, { read }) => judgeFindings(listMigrationFindings(read(at))),
  advice:
    'These are the forms @aws/dsql-lint passes; scripts/check-migration-sql-dsql-lint.ts checks the rest. After each upgrade of that linter, delete here each form it now catches. See docs/knowledge/dsql-postgres-compat-gaps.md §10.',
});
