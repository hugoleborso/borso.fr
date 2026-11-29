import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const SCRIPT = 'apps-importing-shared.sh';
const SHARED = '@borso/shared';

const MANIFESTS: Readonly<Record<string, object>> = {
  talos: { dependencies: { [SHARED]: 'workspace:*' } },
  pragma: { devDependencies: { [SHARED]: 'workspace:*' } },
  'borso-fr': { dependencies: { react: 'catalog:' } },
};

const trees: string[] = [];

function appsImportingShared(changes: string): string {
  const directory = mkdtempSync(join(tmpdir(), 'apps-importing-shared-'));
  trees.push(directory);
  mkdirSync(join(directory, 'scripts', 'deploy'), { recursive: true });
  copyFileSync(resolve(import.meta.dirname, SCRIPT), join(directory, 'scripts', 'deploy', SCRIPT));
  for (const [app, manifest] of Object.entries(MANIFESTS)) {
    mkdirSync(join(directory, 'apps', app), { recursive: true });
    writeFileSync(join(directory, 'apps', app, 'package.json'), JSON.stringify(manifest));
  }
  return execFileSync(join(directory, 'scripts', 'deploy', SCRIPT), [changes], {
    encoding: 'utf8',
  }).trim();
}

afterEach(() => {
  for (const directory of trees.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe('apps-importing-shared.sh', () => {
  it('names every app whose manifest depends on the shared package when it changed', () => {
    expect(JSON.parse(appsImportingShared('["shared","borso-fr"]'))).toStrictEqual([
      'pragma',
      'talos',
    ]);
  });

  it('names no app when the shared package did not change', () => {
    expect(JSON.parse(appsImportingShared('["pragma","talos"]'))).toStrictEqual([]);
  });
});
