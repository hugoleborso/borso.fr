#!/usr/bin/env tsx

import { execFile, execFileSync } from 'node:child_process';
import { basename, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { z } from 'zod';
import {
  isVitestConfiguration,
  listConfigurationsNear,
  listSuiteConfigurations,
  listTestFiles,
  listTestsNobodyRuns,
} from './tests-nobody-runs.core';

const REPOSITORY_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const VITEST = join(REPOSITORY_ROOT, 'node_modules/.bin/vitest');
const listedSchema = z.array(z.object({ file: z.string() }));
const run = promisify(execFile);

function readGit(...words: readonly string[]): readonly string[] {
  const output = execFileSync('git', words, {
    cwd: REPOSITORY_ROOT,
    encoding: 'utf8',
    maxBuffer: 1 << 26,
  });
  return output.split('\0').filter((path) => path !== '');
}

async function listRanBy(configuration: string): Promise<readonly string[]> {
  const { stdout } = await run(
    VITEST,
    ['list', '--filesOnly', '--json', '--config', basename(configuration)],
    { cwd: join(REPOSITORY_ROOT, dirname(configuration)), maxBuffer: 1 << 26 },
  );
  return listedSchema
    .parse(JSON.parse(stdout.slice(stdout.indexOf('['))))
    .map(({ file }) => relative(REPOSITORY_ROOT, file));
}

const tracked = readGit('ls-files', '-z');
const configurations = listSuiteConfigurations(tracked);
const isStaged = process.argv.includes('--staged');
const staged = isStaged
  ? readGit('diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z')
  : [];
const added = isStaged ? readGit('diff', '--cached', '--name-only', '--diff-filter=AR', '-z') : [];
const isWhole = !isStaged || staged.some(isVitestConfiguration);
const tests = listTestFiles(isWhole ? tracked : added);
const asked = new Set(tests.flatMap((test) => listConfigurationsNear(test, configurations)));
const ran = new Set((await Promise.all([...asked].map(listRanBy))).flat());
const forgotten = listTestsNobodyRuns(tests, ran);

for (const test of forgotten) {
  process.stderr.write(
    `[check-tests-nobody-runs] no Vitest configuration runs ${test}. Widen the \`include\` of its workspace, or give the file a name it matches.\n`,
  );
}
if (forgotten.length > 0) process.exitCode = 1;
else
  console.log(`[check-tests-nobody-runs] a suite runs each of the ${tests.length} test files read`);
