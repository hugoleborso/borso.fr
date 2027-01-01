import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { listSourceFiles } from '../source-files.adapter.ts';
import {
  type ExportTarget,
  mapSpecifiers,
  selectAppsReachedBy,
} from './shared-module-importers.core.ts';

const SHARED = 'packages/shared';
const CODE = '**/*.{ts,tsx,js,mjs,cjs,css}';

interface Manifest {
  readonly name: string;
  readonly exports?: Readonly<Record<string, ExportTarget>>;
  readonly dependencies?: Readonly<Record<string, string>>;
  readonly devDependencies?: Readonly<Record<string, string>>;
}

function readManifest(folder: string): Manifest {
  return JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8'));
}

const [changedPaths] = process.argv.slice(2);
if (changedPaths === undefined || changedPaths === '')
  throw new Error(
    "usage: apps-importing-changed-module.ts '<changed paths of packages/shared, JSON>'",
  );
const changed: readonly string[] = JSON.parse(changedPaths);
const { name, exports = {} } = readManifest(SHARED);
const importers = globSync('apps/*').filter((folder) => {
  const { dependencies, devDependencies } = readManifest(folder);
  return name in { ...dependencies, ...devDependencies };
});

const apps = selectAppsReachedBy(
  changed.map((path) => path.slice(SHARED.length + 1)),
  {
    specifierByPath: mapSpecifiers(name, exports),
    sources: listSourceFiles(SHARED, CODE).map((path) => ({
      path: path.slice(SHARED.length + 1),
      text: readFileSync(path, 'utf8'),
    })),
  },
  importers.flatMap((folder) =>
    listSourceFiles(folder, CODE).map((path) => ({
      app: folder.slice('apps/'.length),
      path,
      text: readFileSync(path, 'utf8'),
    })),
  ),
);
console.log(JSON.stringify(apps));
