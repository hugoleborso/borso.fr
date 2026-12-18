#!/usr/bin/env tsx

import { execFileSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ANNOTATION_SEARCH_RADIUS_LINES,
  type BlueprintProject,
  hasDeclarationOf,
  extractFollowsBlueprint,
  inferApplication,
  inferLayer,
  inferProject,
  listAnnotationProblems,
  resolveAnnotationSubject,
  UNRESOLVED_SUBJECT,
} from './blueprint-utils.js';
import {
  describeDetachedClaim,
  listDetachedClaims,
  type MarkerClaim,
} from '../../../scripts/blueprints/subjects.core.js';

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const ROOT_FLAG = '--root';
const BASE_BRANCH = 'origin/main';

function readRepositoryRoot(argumentList: readonly string[]): string {
  const flagIndex = argumentList.indexOf(ROOT_FLAG);
  if (flagIndex === -1) return path.resolve(scriptDirectory, '../../..');
  const root = argumentList[flagIndex + 1];
  if (root === undefined) throw new Error(`${ROOT_FLAG} needs a directory.`);
  return path.resolve(root);
}

const REPOSITORY_ROOT = readRepositoryRoot(process.argv);
const OUTPUT_DIRECTORY = path.join(REPOSITORY_ROOT, '.claude/skills/blueprint');
const SCAN_DIRECTORIES = ['apps', 'infra', 'packages', 'eslint-rules'].map((name) =>
  path.join(REPOSITORY_ROOT, name),
);
const OUTPUT_FILE = path.join(OUTPUT_DIRECTORY, 'blueprint-index.md');
const SKIPPED_DIRECTORY_NAMES = new Set([
  'node_modules',
  'dist',
  'cdk.out',
  'coverage',
  'migrations',
  'public',
]);

const BLUEPRINT_ID_PATTERN = /@Blueprint\s+(\S+)/;
const BLUEPRINT_MARKER = 'Blueprint';
const BLUEPRINT_NAME_PATTERN = /@BlueprintName\s+(.+)/;
const BLUEPRINT_USAGE_PATTERN = /@BlueprintUsage\s+(.+)/;
const BLUEPRINT_DESCRIPTION_PATTERN = /@BlueprintDescription\s+(.+)/;

interface Blueprint {
  readonly id: string;
  readonly name: string;
  readonly hasName: boolean;
  readonly usage: string;
  readonly description: string;
  readonly filePath: string;
  readonly lineNumber: number;
  readonly layer: string;
  readonly project: BlueprintProject;
  readonly application: string;
}

interface FollowerReference {
  readonly blueprintId: string;
  readonly filePath: string;
  readonly lineNumber: number;
  readonly subject: string;
}

function listSourceFiles(directory: string): string[] {
  return fs
    .globSync('**/*.{ts,tsx,js}', {
      cwd: directory,
      exclude: (name) => SKIPPED_DIRECTORY_NAMES.has(path.basename(name)),
    })
    .map((file) => path.join(directory, file));
}

function readTagWithinBlock(
  lines: readonly string[],
  centreIndex: number,
  pattern: RegExp,
): string {
  const firstIndex = Math.max(0, centreIndex - ANNOTATION_SEARCH_RADIUS_LINES);
  const lastIndex = Math.min(lines.length, centreIndex + ANNOTATION_SEARCH_RADIUS_LINES);
  let found = '';
  for (let index = firstIndex; index < lastIndex; index++) {
    const line = lines[index];
    if (line === undefined) continue;
    const captured = pattern.exec(line)?.[1];
    if (captured !== undefined) {
      found = captured.trim();
    }
  }
  return found;
}

interface SourceFile {
  readonly absolutePath: string;
  readonly content: string;
}

function readSourceFile(absolutePath: string): SourceFile {
  return { absolutePath, content: fs.readFileSync(absolutePath, 'utf8') };
}

function extractBlueprints({ absolutePath, content }: SourceFile): Blueprint[] {
  if (!content.includes(BLUEPRINT_MARKER)) return [];
  const lines = content.split('\n');
  const relativePath = path.relative(REPOSITORY_ROOT, absolutePath);
  const blueprints: Blueprint[] = [];

  for (const [index, line] of lines.entries()) {
    const idMatch = BLUEPRINT_ID_PATTERN.exec(line);
    if (idMatch === null) {
      continue;
    }
    const id = idMatch[1];
    if (id === undefined) continue;
    const name = readTagWithinBlock(lines, index, BLUEPRINT_NAME_PATTERN);
    blueprints.push({
      id,
      name: name === '' ? id : name,
      hasName: name !== '',
      usage: readTagWithinBlock(lines, index, BLUEPRINT_USAGE_PATTERN),
      description: readTagWithinBlock(lines, index, BLUEPRINT_DESCRIPTION_PATTERN),
      filePath: relativePath,
      lineNumber: index + 1,
      layer: inferLayer(relativePath),
      project: inferProject(relativePath),
      application: inferApplication(relativePath),
    });
  }
  return blueprints;
}

function extractFollowers({ absolutePath, content }: SourceFile): FollowerReference[] {
  if (!content.includes(BLUEPRINT_MARKER)) return [];
  const relativePath = path.relative(REPOSITORY_ROOT, absolutePath);
  return extractFollowsBlueprint(content).map((entry) => ({
    blueprintId: entry.blueprintId,
    filePath: relativePath,
    lineNumber: entry.lineNumber,
    subject: resolveAnnotationSubject(content, entry.lineNumber),
  }));
}

function countFollowersByBlueprintId(followers: readonly FollowerReference[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const follower of followers) {
    counts.set(follower.blueprintId, (counts.get(follower.blueprintId) ?? 0) + 1);
  }
  return counts;
}

function toIndexRow(blueprint: Blueprint, followerCount: number): string {
  const fileName = path.basename(blueprint.filePath);
  const linkTarget = path.relative(
    OUTPUT_DIRECTORY,
    path.join(REPOSITORY_ROOT, blueprint.filePath),
  );
  const location = `[${fileName}:L${blueprint.lineNumber}](${linkTarget}#L${blueprint.lineNumber})`;
  return [
    blueprint.id,
    blueprint.application,
    blueprint.project,
    blueprint.layer,
    blueprint.name,
    blueprint.usage,
    blueprint.description,
    String(followerCount),
    location,
  ]
    .map((cell) => ` ${cell} `)
    .join('|')
    .replace(/^/, '|')
    .concat('|');
}

function generateMarkdown(
  blueprints: readonly Blueprint[],
  followers: readonly FollowerReference[],
): string {
  const followerCounts = countFollowersByBlueprintId(followers);
  const knownIds = new Set(blueprints.map((blueprint) => blueprint.id));
  const orphanedFollowers = followers.filter((follower) => !knownIds.has(follower.blueprintId));

  const rows = [...blueprints]
    .sort((first, second) => first.id.localeCompare(second.id))
    .map((blueprint) => toIndexRow(blueprint, followerCounts.get(blueprint.id) ?? 0))
    .join('\n');

  const orphanedSection =
    orphanedFollowers.length === 0
      ? 'None.'
      : orphanedFollowers
          .map(
            (follower) =>
              `- \`${follower.blueprintId}\` referenced at \`${follower.filePath}:${follower.lineNumber}\` matches no \`@Blueprint\`.`,
          )
          .join('\n');

  return `# Blueprint index

Auto-generated by \`.claude/skills/blueprint/blueprint-indexing.ts\`. Do not edit
by hand. Run \`/blueprint index\` after adding or changing an annotation.

A blueprint is a canonical example that already lives in this repository, marked
in place with a \`@Blueprint\` JSDoc block. Code that follows one of them carries
a \`// @FollowsBlueprint <id>\` comment, and the follower count below shows how
widely each pattern has actually been adopted.

The rules a blueprint demonstrates are written down in
[\`docs/standards/\`](../../../docs/standards/README.md). The standard states the
rule, and the blueprint is the working example of it.

## Layer reference

Layer is inferred from the file path. Use the table to find the nearest
blueprint when the code you are writing has none of its own.

### Back end, \`apps/<slug>/api/src/\`

| Layer | File pattern | Holds |
|-------|--------------|-------|
| controller | \`*.controller.ts\` | Hono routes, no logic |
| service | \`*.service.ts\` | Orchestration, input and output |
| repository | \`*.repository.ts\` | Drizzle queries only |
| schema | \`*.schema.ts\` | Drizzle tables and Zod input schemas |
| core | \`*.core.ts\` | Pure domain rules, fully covered |
| middleware | \`*.middleware.ts\` | Hono middleware |
| environment | \`*.environment.ts\` | Environment reads kept out of pure files |
| database | \`database/**\` | Client and migrations |

### Front end, \`apps/<slug>/site/\`

| Layer | File pattern | Holds |
|-------|--------------|-------|
| atom | \`components/atoms/**\` | Primitives with no component children |
| molecule | \`components/molecules/**\` | A few atoms, one responsibility |
| organism | \`components/organisms/**\` | A screen region owning interface state |
| route | \`routes/**\` | Routing concerns, composing organisms |
| query | \`lib/queries/**\` | TanStack Query keys and hooks |
| i18n | \`i18n/**\` | Translation catalogues and setup |
| utils | \`*.utils.ts\` | Pure cross-cutting helpers, fully covered |

### Infrastructure, \`infra/\`

| Layer | File pattern | Holds |
|-------|--------------|-------|
| construct | \`src/constructs/**\` | Reusable CDK constructs |
| config | \`*.config.ts\` | Build, test, and migration tool configuration |

### Tooling, \`eslint-rules/\`

| Layer | File pattern | Holds |
|-------|--------------|-------|
| lint-rule | \`eslint-rules/**\` | One custom rule per file, beside its RuleTester suite |

A test is reported in the layer of the code it covers, so \`punch.core.test.ts\`
reads as \`core\`. How much of each layer carries a marker is in
[\`blueprint-coverage.html\`](./blueprint-coverage.html).

## Blueprints

| ID | App | Project | Layer | Name | Usage | Description | Followers | Location |
|----|-----|---------|-------|------|-------|-------------|-----------|----------|
${rows}

## Orphaned followers

${orphanedSection}
`;
}

function toMarkerClaims(followers: readonly FollowerReference[]): MarkerClaim[] {
  return followers
    .filter((follower) => follower.subject !== UNRESOLVED_SUBJECT)
    .map((follower) => ({
      filePath: follower.filePath,
      blueprintId: follower.blueprintId,
      subject: follower.subject,
    }));
}

function git(argumentList: readonly string[]): string {
  return execFileSync('git', argumentList, {
    cwd: REPOSITORY_ROOT,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function readBaseRevision(): string {
  try {
    return git(['merge-base', BASE_BRANCH, 'HEAD']).trim();
  } catch {
    process.stderr.write(
      `Blueprint subjects: ${BASE_BRANCH} has no merge base with HEAD here, so markers are compared against HEAD and only uncommitted changes are checked.\n`,
    );
    return 'HEAD';
  }
}

function buildChangedFileSet(baseRevision: string): Set<string> {
  const changed = git([
    'diff',
    '-z',
    '--name-only',
    '--no-renames',
    '--diff-filter=M',
    baseRevision,
  ]);
  return new Set(changed.split('\0'));
}

function listSubjectDrift(followers: readonly FollowerReference[]): string[] {
  const baseRevision = readBaseRevision();
  const changedFiles = buildChangedFileSet(baseRevision);
  const current = toMarkerClaims(followers).filter((claim) => changedFiles.has(claim.filePath));
  const comparedFiles = [...new Set(current.map((claim) => claim.filePath))];
  const contentAtBase = new Map(
    comparedFiles.map((filePath) => [filePath, git(['show', `${baseRevision}:${filePath}`])]),
  );
  const atBase = toMarkerClaims(
    [...contentAtBase].flatMap(([filePath, content]) =>
      extractFollowers({ absolutePath: path.join(REPOSITORY_ROOT, filePath), content }),
    ),
  );
  return listDetachedClaims(
    atBase,
    current,
    (filePath, subject) =>
      hasDeclarationOf(fs.readFileSync(path.join(REPOSITORY_ROOT, filePath), 'utf8'), subject),
    (filePath, subject) => hasDeclarationOf(contentAtBase.get(filePath) ?? '', subject),
  ).map(describeDetachedClaim);
}

function main(): void {
  const isCheckOnly = process.argv.includes('--check');
  const sourceFiles = SCAN_DIRECTORIES.flatMap((directory) =>
    fs.existsSync(directory) ? listSourceFiles(directory) : [],
  ).map(readSourceFile);

  const blueprints = sourceFiles.flatMap((file) => extractBlueprints(file));
  const followers = sourceFiles.flatMap((file) => extractFollowers(file));
  const markdown = generateMarkdown(blueprints, followers);
  const problems = listAnnotationProblems(blueprints, followers);

  if (isCheckOnly) {
    problems.push(...listSubjectDrift(followers));
  }

  process.stdout.write(
    `Scanned ${sourceFiles.length} source files: ${blueprints.length} blueprint(s), ${followers.length} follower(s).\n`,
  );

  if (isCheckOnly) {
    for (const problem of problems) {
      process.stderr.write(`  ${problem}\n`);
    }
    if (problems.length > 0) {
      process.stderr.write(`\n${problems.length} blueprint annotation problem(s).\n`);
      process.exitCode = 1;
      return;
    }
    fs.writeFileSync(OUTPUT_FILE, markdown, 'utf8');
    process.stdout.write('Annotations are complete; the index was refreshed.\n');
    return;
  }

  for (const blueprint of blueprints) {
    process.stdout.write(`  ${blueprint.id}: ${blueprint.name}\n`);
  }
  fs.writeFileSync(OUTPUT_FILE, markdown, 'utf8');
  process.stdout.write(`Wrote ${path.relative(REPOSITORY_ROOT, OUTPUT_FILE)}\n`);
  for (const problem of problems) {
    process.stderr.write(`  ${problem}\n`);
  }
  if (problems.length > 0) {
    process.stderr.write(`\n${problems.length} blueprint annotation problem(s).\n`);
    process.exitCode = 1;
  }
}

main();
