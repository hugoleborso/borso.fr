#!/usr/bin/env tsx

import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isTestFile } from '../test-file.core';
import {
  type AppSource,
  describeUnderusedModule,
  readExportedSpecifiers,
  selectUnderusedModules,
} from './shared-package-admission.core';

const REPOSITORY_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const APPS_DIRECTORY = join(REPOSITORY_ROOT, 'apps');
const SHARED_MANIFEST = join(REPOSITORY_ROOT, 'packages', 'shared', 'package.json');
const SOURCE_FILE = /\.(ts|tsx|js|mjs)$/u;
const SKIPPED_DIRECTORIES = new Set(['node_modules', 'dist', 'cdk.out', 'coverage', 'reports']);

function listSourceFiles(directory: string): readonly string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory())
      return SKIPPED_DIRECTORIES.has(entry.name) ? [] : listSourceFiles(path);
    return SOURCE_FILE.test(entry.name) ? [path] : [];
  });
}

function readAppSources(): readonly AppSource[] {
  return readdirSync(APPS_DIRECTORY, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) =>
      listSourceFiles(join(APPS_DIRECTORY, entry.name))
        .filter((path) => !isTestFile(relative(REPOSITORY_ROOT, path)))
        .map((path) => ({ app: entry.name, text: readFileSync(path, 'utf8') })),
    );
}

const underused = selectUnderusedModules(
  readExportedSpecifiers(readFileSync(SHARED_MANIFEST, 'utf8')),
  readAppSources(),
);

for (const module of underused) {
  process.stderr.write(`[check-shared-package-admission] ${describeUnderusedModule(module)}\n`);
}
if (underused.length > 0) process.exit(1);
console.log(
  '[check-shared-package-admission] every module of packages/shared is imported by 2 apps or more',
);
