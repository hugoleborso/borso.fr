import {
  readField,
  readListValue,
  readNoneReason,
  stripQuotes,
  type DantotsuDocument,
} from './dantotsu-record.core';
import {
  KIND_FIELD,
  LEVEL_OF_KIND,
  checkMechanismStillThere,
  checkReturnedWays,
  checkWays,
  isHeldByWays,
  WAYS_REQUIRED_FROM,
  type ReadFile,
} from './dantotsu-ways.core';
import { readDefectDot, type EngagedWeakPoint } from './weak-points.core';

export const INTRODUCED_AT_VALUES: readonly string[] = [
  'conception',
  'implementation',
  'self-validation',
  'code-review',
];
export const DETECTED_AT_VALUES: readonly string[] = [
  'typing',
  'linter',
  'local',
  'ci',
  'review',
  'qa',
  'staging',
  'production',
  'operator-deploy',
];
export const SEVERITY_VALUES: readonly string[] = ['low', 'medium', 'high'];
export const ERADICATION_LEVELS: readonly string[] = ['1', '2', '3', '4', '5'];
export const RECURS_REQUIRED_FROM = '2026-10-10';
export const SELF_COMMIT = 'self';
export const TEMPLATE_SECTIONS_REQUIRED_FROM = '2026-11-01';

export const GAP_TITLE_REQUIRED_FROM = '2026-12-28';
export const OPTIONS_REQUIRED_FROM = '2026-12-28';

const OPTIONS_SECTION = '## Options';
const LEAST_OPTIONS = 3;
const TABLE_HEAD_ROWS = 2;

const GAP_TITLE_PATTERN = /\S instead of \S/;
const SHARED_TAGS_FOR_A_RECURRENCE = 2;
const OVERLAPPING_ENTRIES_NAMED = 3;
const LEVEL_FIELD = 'eradication-level';
const LEVELS_THAT_NEED_CODE: ReadonlySet<string> = new Set(['1', '2', '3', '4']);
const MARKDOWN_EXTENSION = '.md';
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const SECTION_HEADING_PATTERN = /^#{2,6}\s+\S/;
const CODE_FENCE_PATTERN = /^\s*```/;
const PULL_REQUEST_PATTERN = /^#\d+(, #\d+)*$/;
const COMMIT_PATTERN = /^[0-9a-f]{7,40}$/;
const FRONT_MATTER_PLACEHOLDER_PATTERN =
  /<[^>]*>|\bTBD\b|(?<![\w./-])pending(?![\w./-])|to-be-filled/i;
const BODY_PLACEHOLDER_PATTERN =
  /<(this-commit|kaizen-commit|this-pr-sha|TBD|to-be-filled[^>]*|pending[^>]*)>/;
const REQUIRED_FIELDS: readonly string[] = [
  'date',
  'introduced-at',
  'detected-at',
  'severity',
  'related-pr',
  'fix-commits',
  'eradication-paths',
  'tags',
  'zone',
];
const ENUMERATED_FIELDS: readonly (readonly [string, readonly string[]])[] = [
  ['introduced-at', INTRODUCED_AT_VALUES],
  ['detected-at', DETECTED_AT_VALUES],
  ['severity', SEVERITY_VALUES],
  [LEVEL_FIELD, ERADICATION_LEVELS],
  [KIND_FIELD, [...LEVEL_OF_KIND.keys()]],
];

export interface SchemaFacts {
  readonly mainCommits: readonly string[];
  readonly trackedPaths: ReadonlySet<string>;
  readonly engagedWeakPoints: readonly EngagedWeakPoint[];
  readonly verifiedSlugs: ReadonlySet<string> | null;
  readonly slugsAddedToMain: ReadonlySet<string>;
  readonly templateSections: readonly string[];
  readonly readFile: ReadFile;
}

export function resolveCommit(prefix: string, mainCommits: readonly string[]): string | null {
  const [only, ...others] = mainCommits.filter((commit) => commit.startsWith(prefix));
  return only !== undefined && others.length === 0 ? only : null;
}

const FIELD_WITH_NO_VALUE =
  'has no value on its line. This reader takes one line per field, so a [list] goes inline';

function checkRequiredFields(
  document: DantotsuDocument,
  fields: ReadonlyMap<string, string>,
): readonly string[] {
  return [...REQUIRED_FIELDS, isHeldByWays(document) ? KIND_FIELD : LEVEL_FIELD]
    .filter((name) => readField(document, name) === undefined)
    .map((name) =>
      fields.has(name)
        ? `${document.slug}: \`${name}:\` ${FIELD_WITH_NO_VALUE}`
        : `${document.slug}: \`${name}:\` is missing`,
    );
}

function checkEnumeratedFields(document: DantotsuDocument): readonly string[] {
  const problems: string[] = [];
  for (const [name, allowed] of ENUMERATED_FIELDS) {
    const value = readField(document, name);
    if (value !== undefined && !allowed.includes(stripQuotes(value))) {
      problems.push(`${document.slug}: \`${name}: ${value}\` is not one of ${allowed.join(' | ')}`);
    }
  }
  return problems;
}

export function readSectionHeadings(markdown: string): readonly string[] {
  const headings: string[] = [];
  let isInsideFence = false;
  for (const line of markdown.split('\n')) {
    if (CODE_FENCE_PATTERN.test(line)) isInsideFence = !isInsideFence;
    else if (!isInsideFence && SECTION_HEADING_PATTERN.test(line)) headings.push(line.trim());
  }
  return headings;
}

function checkSections(
  document: DantotsuDocument,
  templateSections: readonly string[],
): readonly string[] {
  const date = readField(document, 'date');
  if (date === undefined || date < TEMPLATE_SECTIONS_REQUIRED_FROM) return [];
  const headings = readSectionHeadings(document.body);
  const isBeforeOptions = date < OPTIONS_REQUIRED_FROM;
  return [
    ...headings
      .filter((heading) => !templateSections.includes(heading))
      .map((heading) => `${document.slug}: \`${heading}\` is not a section of the template`),
    ...templateSections
      .filter((section) => !headings.includes(section))
      .filter((section) => section !== OPTIONS_SECTION || !isBeforeOptions)
      .map((section) => `${document.slug}: the section \`${section}\` is missing`),
  ];
}

function checkOptions(document: DantotsuDocument): readonly string[] {
  const [, afterHeading] = document.body.split(`\n${OPTIONS_SECTION}\n`);
  if (afterHeading === undefined) return [];
  const options = afterHeading
    .split('\n## ')
    .slice(0, 1)
    .flatMap((section) => section.split('\n'))
    .filter((line) => line.startsWith('|'))
    .slice(TABLE_HEAD_ROWS);
  const linked = options.filter((option) => option.includes('](https://'));
  if (options.length >= LEAST_OPTIONS && linked.length > 0) return [];
  return [
    `${document.slug}: \`${OPTIONS_SECTION}\` compares ${String(options.length)} option(s); write ${String(LEAST_OPTIONS)} or more, one of them linked to the page of a team that ships it`,
  ];
}

function checkTitle(document: DantotsuDocument): readonly string[] {
  const date = readField(document, 'date');
  if (date === undefined || date < GAP_TITLE_REQUIRED_FROM) return [];
  if (GAP_TITLE_PATTERN.test(document.title)) return [];
  return [
    `${document.slug}: the title \`${document.title}\` states no gap to a standard; ` +
      'write "<app or tool>: <what was measured> instead of <the standard>"',
  ];
}

function checkDate(document: DantotsuDocument): readonly string[] {
  const date = readField(document, 'date');
  if (date === undefined || DATE_PATTERN.test(date)) return [];
  return [`${document.slug}: \`date: ${date}\` is not a YYYY-MM-DD date`];
}

function checkPullRequestField(document: DantotsuDocument, name: string): readonly string[] {
  const value = readField(document, name);
  if (value === undefined || readNoneReason(value) !== null) return [];
  if (PULL_REQUEST_PATTERN.test(stripQuotes(value))) return [];
  return [`${document.slug}: \`${name}: ${value}\` is neither '#<number>' nor none (<reason>)`];
}

function checkPlaceholders(
  document: DantotsuDocument,
  fields: ReadonlyMap<string, string>,
): readonly string[] {
  const problems: string[] = [];
  for (const [name, value] of fields) {
    if (readNoneReason(value) === null && FRONT_MATTER_PLACEHOLDER_PATTERN.test(value)) {
      problems.push(`${document.slug}: \`${name}: ${value}\` is a placeholder`);
    }
  }
  const bodyPlaceholder = BODY_PLACEHOLDER_PATTERN.exec(document.body)?.[0];
  if (bodyPlaceholder !== undefined) {
    problems.push(`${document.slug}: the text still carries the placeholder ${bodyPlaceholder}`);
  }
  return problems;
}

function checkFixCommits(document: DantotsuDocument, facts: SchemaFacts): readonly string[] {
  const value = readField(document, 'fix-commits');
  if (value === undefined || readNoneReason(value) !== null) return [];
  const commits = readListValue(value);
  if (commits === null || commits.length === 0) {
    return [`${document.slug}: \`fix-commits:\` lists no commit; write none (<reason>)`];
  }
  const verified = facts.verifiedSlugs === null || facts.verifiedSlugs.has(document.slug);
  const problems: string[] = [];
  for (const commit of commits) {
    if (commit === SELF_COMMIT) continue;
    if (!COMMIT_PATTERN.test(commit)) {
      problems.push(`${document.slug}: \`${commit}\` in fix-commits is not a commit hash`);
    } else if (verified && resolveCommit(commit, facts.mainCommits) === null) {
      problems.push(`${document.slug}: commit ${commit} does not resolve to one commit on main`);
    }
  }
  return problems;
}

function checkEradicationPaths(document: DantotsuDocument, facts: SchemaFacts): readonly string[] {
  const paths = readListValue(readField(document, 'eradication-paths'));
  if (paths === null) return [];
  const verified = facts.verifiedSlugs === null || facts.verifiedSlugs.has(document.slug);
  const problems = paths
    .filter((path) => verified && !facts.trackedPaths.has(path))
    .map((path) => `${document.slug}: eradication path ${path} was never in the repository`);
  const kind = readField(document, KIND_FIELD);
  const level =
    kind === undefined ? readField(document, LEVEL_FIELD) : LEVEL_OF_KIND.get(stripQuotes(kind));
  const namesCode = paths.some((path) => !path.endsWith(MARKDOWN_EXTENSION));
  if (level !== undefined && LEVELS_THAT_NEED_CODE.has(stripQuotes(level)) && !namesCode) {
    problems.push(
      `${document.slug}: ${kind ?? `level ${level}`} names no eradication file other than markdown; ` +
        'an instruction edit is knowledge, level 5',
    );
  }
  return problems;
}

function checkPlacement(document: DantotsuDocument, facts: SchemaFacts): readonly string[] {
  const dot = readDefectDot(document);
  if (dot === null) return [];
  const isVerified = facts.verifiedSlugs === null || facts.verifiedSlugs.has(document.slug);
  const isListed =
    dot.weakPoint === null || facts.engagedWeakPoints.some(({ id }) => id === dot.weakPoint);
  return [
    ...(isVerified && !facts.trackedPaths.has(dot.zone) ? [`zone ${dot.zone} names no path`] : []),
    ...(isListed ? [] : [`weak-point ${String(dot.weakPoint)} is not in weak-points.md`]),
  ].map((problem) => `${document.slug}: ${problem}`);
}

function checkDateOfNewEntry(
  document: DantotsuDocument,
  { slugsAddedToMain }: SchemaFacts,
): readonly string[] {
  if (!slugsAddedToMain.has(document.slug) || isHeldByWays(document)) return [];
  return [
    `${document.slug}: is new and dated before ${WAYS_REQUIRED_FROM}, the day entries started to ` +
      'run their ways; write the day it is added',
  ];
}

function checkTags(document: DantotsuDocument): readonly string[] {
  const tags = readListValue(readField(document, 'tags'));
  if (tags !== null && tags.length > 0) return [];
  return [`${document.slug}: \`tags:\` must be a non-empty [list]`];
}

function selectOverlappingEntries(
  document: DantotsuDocument,
  date: string,
  corpus: readonly DantotsuDocument[],
): readonly string[] {
  const tags = readListValue(readField(document, 'tags'));
  if (tags === null) return [];
  return corpus
    .filter((other) => other.slug !== document.slug && (readField(other, 'date') ?? '') <= date)
    .filter((other) => {
      const otherTags = readListValue(readField(other, 'tags'));
      return (
        otherTags !== null &&
        otherTags.filter((tag) => tags.includes(tag)).length >= SHARED_TAGS_FOR_A_RECURRENCE
      );
    })
    .map((other) => other.slug);
}

function checkRecurs(
  document: DantotsuDocument,
  corpus: readonly DantotsuDocument[],
): readonly string[] {
  const value = readField(document, 'recurs');
  if (value !== undefined) {
    if (readNoneReason(value) !== null) return [];
    const slugs = readListValue(value);
    if (slugs === null || slugs.length === 0) {
      return [`${document.slug}: \`recurs:\` is neither a [list] of entries nor none (<reason>)`];
    }
    const known = new Set(corpus.map((entry) => entry.slug));
    return slugs
      .filter((slug) => !known.has(slug))
      .map((slug) => `${document.slug}: recurs names ${slug}, which is not a dantotsu`);
  }
  const date = readField(document, 'date') ?? '';
  if (date < RECURS_REQUIRED_FROM) return [];
  const overlapping = selectOverlappingEntries(document, date, corpus);
  if (overlapping.length === 0) return [];
  return [
    `${document.slug}: shares ${String(SHARED_TAGS_FOR_A_RECURRENCE)} or more tags with ` +
      `${overlapping.slice(0, OVERLAPPING_ENTRIES_NAMED).join(', ')}; write recurs: [<entry>] ` +
      'naming the one this repeats, or recurs: none (<why it is a different class>)',
  ];
}

function selectRepeatedEntries(
  document: DantotsuDocument,
  corpus: readonly DantotsuDocument[],
): readonly DantotsuDocument[] {
  const slugs = readListValue(readField(document, 'recurs'));
  return corpus.filter(({ slug }) => slugs?.includes(slug) === true);
}

export function selectSchemaProblems(
  corpus: readonly DantotsuDocument[],
  facts: SchemaFacts,
): readonly string[] {
  const problems: string[] = [];
  for (const document of corpus) {
    const fields = document.fields;
    if (fields === null) {
      problems.push(`${document.slug}: has no front matter`);
      continue;
    }
    problems.push(
      ...checkRequiredFields(document, fields),
      ...checkEnumeratedFields(document),
      ...checkTitle(document),
      ...checkDate(document),
      ...checkDateOfNewEntry(document, facts),
      ...checkPullRequestField(document, 'related-pr'),
      ...checkPlaceholders(document, fields),
      ...checkFixCommits(document, facts),
      ...checkEradicationPaths(document, facts),
      ...checkPlacement(document, facts),
      ...checkTags(document),
      ...checkRecurs(document, corpus),
      ...checkSections(document, facts.templateSections),
      ...checkOptions(document),
      ...checkWays(document),
      ...checkMechanismStillThere(document, facts.readFile),
      ...checkReturnedWays(document, selectRepeatedEntries(document, corpus)),
    );
  }
  return problems;
}
