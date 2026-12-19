// @FollowsBlueprint adapter-external-service
import * as fs from 'node:fs';
import * as path from 'node:path';

const SKIPPED_DIRECTORY_NAMES = new Set([
  'node_modules',
  'dist',
  'cdk.out',
  'coverage',
  'migrations',
  'public',
  '__fixtures__',
]);

export function listSourceFiles(directory: string, pattern = '**/*.{ts,tsx,js}'): string[] {
  return fs
    .globSync(pattern, {
      cwd: directory,
      exclude: (name) => SKIPPED_DIRECTORY_NAMES.has(path.basename(name)),
    })
    .map((file) => path.join(directory, file));
}
