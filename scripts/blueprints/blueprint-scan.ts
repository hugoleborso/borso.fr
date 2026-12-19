import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ANNOTATION_SEARCH_RADIUS_LINES,
  type BlueprintProject,
  extractFollowsBlueprint,
  inferApplication,
  inferLayer,
  inferProject,
  resolveAnnotationSubject,
} from './blueprint-utils.js';

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const ROOT_FLAG = '--root';

function readRepositoryRoot(argumentList: readonly string[]): string {
  const flagIndex = argumentList.indexOf(ROOT_FLAG);
  if (flagIndex === -1) return path.resolve(scriptDirectory, '../..');
  const root = argumentList[flagIndex + 1];
  if (root === undefined) throw new Error(`${ROOT_FLAG} needs a directory.`);
  return path.resolve(root);
}

export const REPOSITORY_ROOT = readRepositoryRoot(process.argv);
const SCAN_DIRECTORIES = ['apps', 'infra', 'packages', 'eslint-rules'].map((name) =>
  path.join(REPOSITORY_ROOT, name),
);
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

export interface Blueprint {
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

export interface FollowerReference {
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

export interface SourceFile {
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

export function extractFollowers({ absolutePath, content }: SourceFile): FollowerReference[] {
  if (!content.includes(BLUEPRINT_MARKER)) return [];
  const relativePath = path.relative(REPOSITORY_ROOT, absolutePath);
  return extractFollowsBlueprint(content).map((entry) => ({
    blueprintId: entry.blueprintId,
    filePath: relativePath,
    lineNumber: entry.lineNumber,
    subject: resolveAnnotationSubject(content, entry.lineNumber),
  }));
}

export interface BlueprintScan {
  readonly sourceFiles: readonly SourceFile[];
  readonly blueprints: readonly Blueprint[];
  readonly followers: readonly FollowerReference[];
}

export function scanBlueprints(): BlueprintScan {
  const sourceFiles = SCAN_DIRECTORIES.flatMap((directory) =>
    fs.existsSync(directory) ? listSourceFiles(directory) : [],
  ).map(readSourceFile);
  return {
    sourceFiles,
    blueprints: sourceFiles.flatMap((file) => extractBlueprints(file)),
    followers: sourceFiles.flatMap((file) => extractFollowers(file)),
  };
}
