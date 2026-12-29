#!/usr/bin/env tsx

import { git, listAddedPaths } from '../branch-paths.adapter.js';
import {
  describeRepeatedModule,
  listRepeatedModules,
  readTrackedFiles,
} from './repeated-module.core.js';

const RULE = '[check-repeated-modules]';
const LIST_FLAG = '--list';

const tracked = readTrackedFiles(git(['ls-files', '-s', '-z', 'apps', 'packages/shared']));

function listRepeated(paths: readonly string[]) {
  return listRepeatedModules(paths, tracked, (path) => git(['show', `:${path}`]));
}

if (process.argv.includes(LIST_FLAG)) {
  for (const { path, heldBy } of listRepeated(tracked.map(({ path }) => path))) {
    if (heldBy.every((holder) => path < holder)) console.log([path, ...heldBy].join(' '));
  }
} else {
  const repeated = listRepeated(listAddedPaths('--find-renames=100%'));
  for (const module of repeated) {
    process.stderr.write(`${RULE} ${describeRepeatedModule(module)}\n`);
  }
  if (repeated.length > 0) process.exitCode = 1;
  else console.log(`${RULE} no added file repeats another application's`);
}
