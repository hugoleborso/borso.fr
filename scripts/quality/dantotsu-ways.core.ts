import { ERADICATION_HEADING, readEradicationSection } from '../standards/provenance.core';
import {
  readField,
  readListValue,
  stripQuotes,
  type DantotsuDocument,
} from './dantotsu-record.core';

export const WAYS_REQUIRED_FROM = '2026-12-29';
export const WAYS_TABLE_HEAD = '| Way | Run | Result |';
export const REFUSED = 'refused';
export const PASSES = 'passes';
export const OPEN_LEVEL = 'open';

export const LEVEL_OF_KIND: ReadonlyMap<string, string> = new Map([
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
const RETIRED_FIELD = 'eradication-level';
export const KIND_FIELD = 'eradication-kind';
const RETIRED_LABEL_PATTERN =
  /^\*\*(Type|Proof it can fail|Similar instances|Proposed|What stays possible|What it lets through)\b/gm;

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

export function computeEradicationLevel(document: DantotsuDocument): string {
  const ways = readWays(document);
  if (ways.some(({ result }) => result !== REFUSED)) return OPEN_LEVEL;
  if (!isHeldByWays(document)) return readField(document, RETIRED_FIELD) ?? '';
  const kind = readField(document, KIND_FIELD);
  const level = kind === undefined ? undefined : LEVEL_OF_KIND.get(stripQuotes(kind));
  return level === undefined || ways.length === 0 ? OPEN_LEVEL : level;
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

function selectRetiredParts(document: DantotsuDocument): readonly string[] {
  const isLevelTyped = readField(document, RETIRED_FIELD) !== undefined;
  return [
    ...(isLevelTyped ? [`\`${RETIRED_FIELD}:\``] : []),
    ...[...document.body.matchAll(RETIRED_LABEL_PATTERN)].map(([label]) => `${label}**`),
  ].map(
    (part) =>
      `${part} left the template; the kind is in \`${KIND_FIELD}:\`, each way held or let ` +
      'through is a row, and the level is computed from them',
  );
}

export function checkWays(document: DantotsuDocument): readonly string[] {
  const ways = readWays(document);
  const problems = ways.flatMap(checkRow);
  if (isHeldByWays(document)) {
    if (ways.length < LEAST_WAYS) {
      problems.push(
        `\`${ERADICATION_HEADING}\` runs its mechanism on ${String(ways.length)} way(s) under ` +
          `\`${WAYS_TABLE_HEAD}\`; list the reported one and each the dantotsu-reviewer returned`,
      );
    }
    problems.push(...selectRetiredParts(document));
  }
  return problems.map((problem) => `${document.slug}: ${problem}`);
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
    if (!TEST_FILE_PATTERN.test(path) || removeQuoting(text).includes(removeQuoting(way))) {
      return [];
    }
    return [`"${way}" is refused by ${path}, and no test there carries that way in its title`];
  });
}

export function checkMechanismStillThere(
  document: DantotsuDocument,
  readFile: ReadFile,
): readonly string[] {
  const refused = readWays(document).filter(({ result }) => result === REFUSED);
  const isClaimed = isHeldByWays(document) && refused.length > 0;
  const paths = isClaimed ? readListValue(readField(document, 'eradication-paths')) : null;
  const gone = paths?.filter((path) => (readFile(path) ?? '').trim() === '') ?? [];
  return [
    ...gone.map((path) => `eradication path ${path} is missing or empty; run each way again`),
    ...refused.flatMap((way) => checkRefusedWay(way, readFile)),
  ].map((problem) => `${document.slug}: ${problem}`);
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
