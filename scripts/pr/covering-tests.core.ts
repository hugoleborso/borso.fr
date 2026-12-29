// @FollowsBlueprint utils-pure-module
const BEHAVIOURS_HEADING = /^#{2,} (?:Behaviou?rs?|Use cases?)\b/iu;
const NEXT_SECTION = /^## /u;
const BEHAVIOUR = /^(?:\d+\.|-) /u;
const RULE_ROW = /^\|[\s|:-]+\|$/u;
const HELD_ELSEWHERE: ReadonlySet<string> = new Set(['visual', 'structural']);
const RULE = '[feature-records]';
const SPEC_IN_ITS_FOLDER = 'spec/spec.md';
const TABLE_IN_ITS_FOLDER = 'validation/covering-tests.md';

type ReadFile = (path: string) => string | null;

interface CoveringTest {
  readonly behaviour: string | undefined;
  readonly file: string;
  readonly title: string;
}

export function countBehaviours(spec: string): number {
  const lines = spec.split('\n');
  const heading = lines.findIndex((line) => BEHAVIOURS_HEADING.test(line));
  if (heading === -1) return 0;
  const section = lines.slice(heading + 1);
  const next = section.findIndex((line) => NEXT_SECTION.test(line));
  return section
    .slice(0, next === -1 ? section.length : next)
    .filter((line) => BEHAVIOUR.test(line)).length;
}

function readCoveringTests(table: string): readonly CoveringTest[] {
  const lines = table.split('\n');
  const rule = lines.findIndex((line) => RULE_ROW.test(line));
  return lines
    .slice(rule + 1)
    .filter((line) => line.startsWith('|'))
    .map((line) => {
      const [, behaviour, file = '', title = ''] = line
        .split(/(?<!\\)\|/u)
        .map((cell) => cell.trim().replaceAll('\\|', '|'));
      return { behaviour, file: file.replaceAll('`', ''), title };
    });
}

function isHeld({ file, title }: CoveringTest, readFile: ReadFile): boolean {
  if (title === '') return false;
  return HELD_ELSEWHERE.has(file) || readFile(file)?.includes(title) === true;
}

export function checkCoveringTests(spec: string, readFile: ReadFile): readonly string[] {
  const behaviours = countBehaviours(String(readFile(spec)));
  if (behaviours === 0) return [];
  const path = spec.replace(SPEC_IN_ITS_FOLDER, TABLE_IN_ITS_FOLDER);
  const table = readFile(path);
  if (table === null) {
    return [
      `${RULE}   - the test of each behaviour. ${spec} lists ${String(behaviours)}. Walk them one by one, find the test that goes red when the behaviour is false, and write the ones missing. Then write ${path} as the table | Behaviour | Test file | Test title |, each first cell opening on the rank of the behaviour in the list, 1 to ${String(behaviours)}. When no test can hold one, its file reads "visual" or "structural" and its title says what does.`,
    ];
  }
  const rows = readCoveringTests(table);
  const named = new Set(rows.map(({ behaviour }) => Number.parseInt(String(behaviour), 10)));
  const missing = Array.from({ length: behaviours }, (_, index) => index + 1).filter(
    (rank) => !named.has(rank),
  );
  return [
    ...(missing.length > 0
      ? [
          `${RULE}   - the test of each behaviour. ${spec} lists ${String(behaviours)}, and ${path} has no row for ${missing.join(', ')}.`,
        ]
      : []),
    ...rows
      .filter((row) => !isHeld(row, readFile))
      .map(
        ({ behaviour, file, title }) =>
          `${RULE}   - a test that exists. ${path} says "${title}" in ${file} holds "${behaviour}", and that file holds no such title.`,
      ),
  ];
}
