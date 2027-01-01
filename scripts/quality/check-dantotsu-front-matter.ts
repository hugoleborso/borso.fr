#!/usr/bin/env tsx

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  DANTOTSUS_DIRECTORY,
  REPOSITORY_ROOT,
  readDantotsuCorpus,
  readPathsEverTracked,
  readUntrackedPaths,
  runGit,
} from './dantotsu-corpus';
import { readSectionHeadings, selectSchemaProblems } from './dantotsu-schema.core';
import { readEngagedWeakPoints } from './weak-points.core';

const MAIN_REFERENCE = 'origin/main';
const TEMPLATE_PATH = join(DANTOTSUS_DIRECTORY, '_template.md');
const ENGAGED_WEAK_POINTS_PATH = join(DANTOTSUS_DIRECTORY, '..', 'quality', 'weak-points.md');
const STAGED_DANTOTSU_PATTERN = /^docs\/dantotsus\/(.+)\.md$/;

function refuseShallowClone(): void {
  if (runGit(['rev-parse', '--is-shallow-repository']).trim() !== 'true') return;
  process.stderr.write(
    '[check-dantotsu-front-matter] this clone is shallow, so every fix commit older than its ' +
      'cut-off would read as missing from main. Run `git fetch --unshallow origin` and check again.\n',
  );
  process.exit(1);
}

function readMainCommits(): readonly string[] {
  refuseShallowClone();
  try {
    return runGit(['rev-list', MAIN_REFERENCE])
      .split('\n')
      .filter((line) => line.length > 0);
  } catch {
    process.stderr.write(
      `[check-dantotsu-front-matter] ${MAIN_REFERENCE} is not available here; run \`git fetch origin main\` first.\n`,
    );
    process.exit(1);
  }
}

function readChangedSlugs(...selection: readonly string[]): ReadonlySet<string> {
  const slugs = new Set<string>();
  for (const path of runGit(['diff', '--cached', '--name-only', ...selection]).split('\n')) {
    const slug = STAGED_DANTOTSU_PATTERN.exec(path)?.[1];
    if (slug !== undefined) slugs.add(slug);
  }
  return slugs;
}

function readPathsTheCheckAccepts(isStaged: boolean): ReadonlySet<string> {
  const everTracked = readPathsEverTracked(MAIN_REFERENCE);
  return isStaged ? everTracked : new Set([...everTracked, ...readUntrackedPaths()]);
}

function readFileOrFolder(path: string): string | null {
  const place = join(REPOSITORY_ROOT, path);
  if (!existsSync(place)) return null;
  return statSync(place).isDirectory()
    ? readdirSync(place).join('\n')
    : readFileSync(place, 'utf8');
}

function main(): void {
  const isStaged = process.argv.includes('--staged');
  const corpus = readDantotsuCorpus();
  const problems = selectSchemaProblems(corpus, {
    mainCommits: readMainCommits(),
    trackedPaths: readPathsTheCheckAccepts(isStaged),
    engagedWeakPoints: readEngagedWeakPoints(readFileSync(ENGAGED_WEAK_POINTS_PATH, 'utf8')),
    verifiedSlugs: isStaged ? readChangedSlugs('--diff-filter=ACMR') : null,
    slugsAddedToMain: readChangedSlugs(
      '--diff-filter=A',
      '--find-renames',
      MAIN_REFERENCE,
      '--',
      'docs/dantotsus',
    ),
    templateSections: readSectionHeadings(readFileSync(TEMPLATE_PATH, 'utf8')),
    readFile: readFileOrFolder,
  });
  if (problems.length === 0) {
    process.stdout.write(
      `[check-dantotsu-front-matter] ${String(corpus.length)} dantotsus carry a complete, resolvable record\n`,
    );
    return;
  }
  for (const problem of problems) process.stderr.write(`  ${problem}\n`);
  process.stderr.write(
    '\nA dantotsu is the record of a defect and of the change that removed it. ' +
      'The fields above are what the weak-point map and the recurrence list read, ' +
      'and a commit that does not resolve on main, a placeholder, a kind the ' +
      'eradication paths do not support, or a removal or a way nobody ran is a record nobody can check. ' +
      'The contract is in .claude/skills/dantotsu/standard.md.\n',
  );
  process.exitCode = 1;
}

main();
