#!/usr/bin/env tsx

import { git } from '../branch-paths.adapter.js';
import {
  describeRepeatedModule,
  listRepeatedModules,
  readTrackedFiles,
} from './repeated-module.core.js';

const RULE = '[check-repeated-modules]';

const tracked = readTrackedFiles(git(['ls-files', '-s', '-z', 'apps', 'packages/shared']));
const repeated = listRepeatedModules(tracked, (path) => git(['show', `:${path}`]));

for (const module of repeated) {
  process.stderr.write(`${RULE} ${describeRepeatedModule(module)}\n`);
}
if (repeated.length > 0) process.exitCode = 1;
else console.log(`${RULE} no file repeats another application's`);
