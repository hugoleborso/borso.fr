import { ERADICATION_HEADING, readEradicationSection } from '../standards/provenance.core';
import { readField, stripQuotes, type DantotsuDocument } from './dantotsu-record.core';

export const WAYS_REQUIRED_FROM = '2026-12-29';
export const WAYS_TABLE_HEAD = '| Way | Run | Result |';
export const REFUSED = 'refused';
export const PASSES = 'passes';
export const OPEN_LEVEL = 'open';

const REMOVED = 'removed';
export const LEVEL_OF_KIND: ReadonlyMap<string, string> = new Map([
  [REMOVED, '0'],
  ['structure', '1'],
  ['check', '2'],
  ['patch', '3'],
  ['detection', '4'],
  ['knowledge', '5'],
]);

const RESULTS: readonly string[] = [REFUSED, PASSES];
const LEAST_WAYS = 2;
const CELL_SEPARATOR = /(?<!\\)\|/;
const COMMAND_PATTERN = /`[^`<][^`]*`/;
const CODE_SPAN_PATTERN = /`[^`]+`/g;
const RUN_FILE_PATTERN = /(?<![\w@./*-])[\w@./-]+\.(?:tsx?|m?js|sh|pl|py)\b/g;
const TEST_FILE_PATTERN = /\.test\.tsx?$/;
const QUOTING_PATTERN = /[`\\]/g;
export const LEVEL_FIELD = 'eradication-level';
export const KIND_FIELD = 'eradication-kind';
const REMOVAL_PATTERN = /^\*\*Gone:\*\* [^<\s][\s\S]*^\*\*Search:\*\* `[^`<]/m;

export interface Way {
  readonly way: string;
  readonly run: string;
  readonly result: string;
}

export type ReadFile = (path: string) => string | null;

export function readWays(document: DantotsuDocument): readonly Way[] {
  const [, afterHead] = readEradicationSection(document.body).split(`\n${WAYS_TABLE_HEAD}\n`);
  if (afterHead === undefined) return [];
  const [, ...lines] = afterHead.split('\n');
  const firstLineAfter = lines.findIndex((line) => !line.startsWith('|'));
  const rows = firstLineAfter === -1 ? lines : lines.slice(0, firstLineAfter);
  return rows.map((row) => {
    const [way = '', run = '', result = '', ...others] = row
      .split(CELL_SEPARATOR)
      .slice(1, -1)
      .map((cell) => cell.trim());
    return { way, run, result: [result, ...others].join(' | ') };
  });
}

export function isHeldByWays(document: DantotsuDocument): boolean {
  return (readField(document, 'date') ?? '') >= WAYS_REQUIRED_FROM;
}

function readKind(document: DantotsuDocument): string {
  return stripQuotes(String(readField(document, KIND_FIELD)));
}

function listMissingProof(document: DantotsuDocument): readonly string[] {
  if (!isHeldByWays(document)) return [];
  if (readKind(document) === REMOVED) {
    if (REMOVAL_PATTERN.test(readEradicationSection(document.body))) return [];
    return [
      `\`${ERADICATION_HEADING}\` says neither what is gone nor how to see that no copy is left; ` +
        'write a line opening on **Gone:**, then one on **Search:** and its `command`',
    ];
  }
  const count = readWays(document).length;
  if (count >= LEAST_WAYS) return [];
  return [
    `\`${ERADICATION_HEADING}\` runs its mechanism on ${String(count)} way(s) under ` +
      `\`${WAYS_TABLE_HEAD}\`; list the reported one and each the dantotsu-reviewer returned`,
  ];
}

export function computeEradicationLevel(document: DantotsuDocument): string {
  if (readWays(document).some(({ result }) => result !== REFUSED)) return OPEN_LEVEL;
  if (!isHeldByWays(document)) return readField(document, LEVEL_FIELD) ?? '';
  if (listMissingProof(document).length > 0) return OPEN_LEVEL;
  return LEVEL_OF_KIND.get(readKind(document)) ?? OPEN_LEVEL;
}

function checkRow({ way, run, result }: Way): string[] {
  return [
    ...(way === '' ? ['a row of the table names no way'] : []),
    ...(COMMAND_PATTERN.test(run)
      ? []
      : [`the way "${way}" names no \`command or test\` that ran it`]),
    ...(RESULTS.includes(result)
      ? []
      : [`the way "${way}" ends on "${result}", which is not ${RESULTS.join(' or ')}`]),
  ];
}

export function checkWays(document: DantotsuDocument): readonly string[] {
  return [...readWays(document).flatMap(checkRow), ...listMissingProof(document)].map(
    (problem) => `${document.slug}: ${problem}`,
  );
}

function readRunFiles(run: string): readonly string[] {
  return [...run.matchAll(CODE_SPAN_PATTERN)].flatMap(([command]) =>
    [...command.matchAll(RUN_FILE_PATTERN)].map(([path]) => path),
  );
}

function removeQuoting(text: string): string {
  return text.replaceAll(QUOTING_PATTERN, '');
}

function checkRefusedWay({ way, run }: Way, readFile: ReadFile): readonly string[] {
  return readRunFiles(run).flatMap((path) => {
    const text = readFile(path) ?? '';
    if (text.trim() === '') {
      return [`"${way}" is refused by ${path}, which is missing or empty; run the way again`];
    }
    if (!TEST_FILE_PATTERN.test(path) || removeQuoting(text).includes(removeQuoting(way)))
      return [];
    return [`"${way}" is refused by ${path}, and no test there carries that way in its title`];
  });
}

export function checkMechanismStillThere(
  document: DantotsuDocument,
  readFile: ReadFile,
): readonly string[] {
  return readWays(document)
    .filter(({ result }) => result === REFUSED)
    .flatMap((way) => checkRefusedWay(way, readFile))
    .map((problem) => `${document.slug}: ${problem}`);
}

export function checkReturnedWays(
  document: DantotsuDocument,
  repeated: readonly DantotsuDocument[],
): readonly string[] {
  if (!isHeldByWays(document)) return [];
  const link = `](./${document.slug}.md)`;
  return repeated
    .filter(
      (earlier) =>
        !readWays(earlier).some(({ way, result }) => way.includes(link) && result === PASSES),
    )
    .map(
      (earlier) =>
        `${document.slug}: ${earlier.slug} let this way through and does not say so; add to its ` +
        `\`${ERADICATION_HEADING}\`, under \`${WAYS_TABLE_HEAD}\`, the row ` +
        `| <the way>, in [<title>${link} | \`<command>\` | ${PASSES} |`,
    );
}
