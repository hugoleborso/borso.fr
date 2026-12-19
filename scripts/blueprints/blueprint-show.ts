#!/usr/bin/env tsx

import * as fs from 'node:fs';
import * as path from 'node:path';
import { REPOSITORY_ROOT, scanBlueprints } from './blueprint-scan.js';
import {
  renderBlueprint,
  renderLayer,
  renderList,
  renderUnknown,
  selectBlueprints,
  type ShownBlueprint,
} from './show.core.js';
import { isTestFile } from '../test-file.core.js';

const USAGE = [
  'usage: scripts/blueprint.sh list',
  '       scripts/blueprint.sh show <id-or-layer>...',
  '       scripts/blueprint.sh help',
  '  list  prints every blueprint by layer, with its usage note.',
  '  show  prints a blueprint by id: its path, its usage note and the annotated source.',
  '        Given a layer, it prints the blueprints of that layer to choose from.',
  '',
  'Code that copies a blueprint says so on the line above its declaration:',
  '',
  '  // @FollowsBlueprint service-orchestration',
  '  export async function transferRunner() {}',
  '',
  'A pattern no blueprint covers is declared in place, on the code that is its',
  'best example. The identifier is kebab-case and opens with its layer, and the',
  'usage note opens with "Use". The comment is the only edit to that file.',
  '',
  '  /**',
  '   * @Blueprint service-orchestration',
  '   * @BlueprintName Service Orchestration',
  '   * @BlueprintUsage Use for a workflow that reads, decides, then writes.',
  '   * @BlueprintDescription What the annotated code does.',
  '   */',
  '',
  'The commit hook and CI refuse a missing tag, a duplicated identifier, a',
  'marker naming no blueprint, and a new unmarked file under apps/ in a layer',
  'whose files mostly carry a marker.',
  '',
].join('\n');
const USAGE_EXIT_CODE = 2;

function readBlueprints(): ShownBlueprint[] {
  const { blueprints, followers } = scanBlueprints();
  const followerCounts = new Map<string, number>();
  for (const follower of followers) {
    followerCounts.set(follower.blueprintId, (followerCounts.get(follower.blueprintId) ?? 0) + 1);
  }
  return blueprints.map((blueprint) => ({
    ...blueprint,
    isTest: isTestFile(blueprint.filePath),
    followerCount: followerCounts.get(blueprint.id) ?? 0,
  }));
}

function didPrint(query: string, blueprints: readonly ShownBlueprint[]): boolean {
  const selection = selectBlueprints(query, blueprints);
  if (selection.kind === 'unknown') {
    process.stderr.write(`${renderUnknown(selection.query, selection.nearIds)}\n`);
    return false;
  }
  if (selection.kind === 'layer') {
    process.stdout.write(`${renderLayer(selection.layer, selection.blueprints)}\n`);
    return true;
  }
  const content = fs.readFileSync(path.join(REPOSITORY_ROOT, selection.blueprint.filePath), 'utf8');
  process.stdout.write(`${renderBlueprint(selection.blueprint, content)}\n`);
  return true;
}

function main(): void {
  const [command, ...queries] = process.argv.slice(2);
  if (command === 'list' && queries.length === 0) {
    process.stdout.write(renderList(readBlueprints()));
    return;
  }
  if (command === 'show' && queries.length > 0) {
    const blueprints = readBlueprints();
    const outcomes = queries.map((query) => didPrint(query, blueprints));
    if (outcomes.includes(false)) process.exitCode = 1;
    return;
  }
  if (command === 'help') {
    process.stdout.write(USAGE);
    return;
  }
  process.stderr.write(USAGE);
  process.exitCode = USAGE_EXIT_CODE;
}

main();
