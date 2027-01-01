import type { Repository } from './repository.types.ts';
import { defineGate, type Finding, judgeFindings, NOT_JUDGED } from './runner.core.ts';

const SPEC = /^docs\/features\/.+\/spec\.md$/u;
const CREATED_TABLE = /CREATE TABLE(?: IF NOT EXISTS)? "?([a-z_][a-z0-9_]*)/giu;
const RECORDS_SECTION = /^### Records.*\n([\s\S]*?)(?=^#|(?![\s\S]))/mu;
const ANSWER = /\d{4}-\d{2}-\d{2}|^\s*library: \S/u;
const CELLS_OF_A_ROW = 4;

function readApplication(path: string): string {
  return path.split('/')[path.startsWith('apps/') ? 1 : 2] ?? '';
}

function listCreatedTables(spec: string, { list, read, isAddedByBranch }: Repository): string[] {
  const application = readApplication(spec);
  const migrations = list(new RegExp(`^apps/${application}/.+/migrations/.+\\.sql$`, 'u'));
  const names = [spec, ...migrations.filter(isAddedByBranch)].flatMap((path) =>
    [...read(path).matchAll(CREATED_TABLE)].map(([, name = '']) => name.toLowerCase()),
  );
  return [...new Set(names)].toSorted();
}

function findRecordFinding(table: string, records: readonly string[]): Finding | null {
  const row = records.find((line) => new RegExp(`^\\|\\s*\`?${table}\`?\\s*\\|`, 'u').test(line));
  if (row === undefined) {
    return { why: `the branch creates table ${table}, and ### Records has no row for it` };
  }
  const cells = row.split('|').slice(1, -1);
  if (cells.length >= CELLS_OF_A_ROW && ANSWER.test(cells[CELLS_OF_A_ROW - 1] ?? '')) return null;
  return {
    why: `the Records row for ${table} needs four cells, the last one the operator's dated answer, or library: <package> for a table whose shape a library dictates: ${row}`,
  };
}

export const gate = defineGate({
  judgedOn: 'tree',
  scope:
    /^. (?:docs\/features\/.*\/spec\/spec\.md|apps\/[^/]+\/api\/src\/database\/migrations\/[^/]+\.sql)$/u,
  subjects: ({ list }) => list(SPEC).map((at) => ({ at })),
  isTouched: ({ at }, { paths }) =>
    paths.has(at) ||
    [...paths].some(
      (path) => path.endsWith('.sql') && readApplication(path) === readApplication(at),
    ),
  judge: ({ at }, repository) => {
    if (repository.isOnMain(at)) return NOT_JUDGED;
    const records = (RECORDS_SECTION.exec(repository.read(at))?.[1] ?? '').split('\n');
    return judgeFindings(
      listCreatedTables(at, repository).flatMap((table) => findRecordFinding(table, records) ?? []),
    );
  },
  mayJudgeNone: 'a branch may write no spec',
  advice:
    'Ask the operator, one closed question per table, before the plan starts: is it its own record or part of another one, where is it created from, and which existing screen counts or shows it? Write | table | own record or part of | created from | answer, YYYY-MM-DD | under ### Records. See docs/dantotsus/the-operator-redrew-the-feature-on-the-preview.md.',
});
