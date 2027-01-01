import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const SCRIPT = resolve(import.meta.dirname, 'pre-push-apps.sh');
const DEPENDS_ON_SHARED = JSON.stringify({ dependencies: { '@borso/shared': 'workspace:*' } });

const FILES: Readonly<Record<string, string>> = {
  'packages/shared/package.json': JSON.stringify({
    name: '@borso/shared',
    exports: { './text': './text.ts', './price': './price.ts' },
  }),
  'packages/shared/text.ts': '',
  'packages/shared/price.ts': '',
  'apps/pragma/package.json': DEPENDS_ON_SHARED,
  'apps/pragma/title.ts': "import '@borso/shared/text';",
  'apps/talos/package.json': DEPENDS_ON_SHARED,
  'apps/talos/basket.ts': "import '@borso/shared/price';",
};

const workspaces: string[] = [];

function listAppsReachedBy(...changed: readonly string[]): readonly string[] {
  const workspace = mkdtempSync(join(tmpdir(), 'pre-push-apps-'));
  workspaces.push(workspace);
  for (const [path, content] of Object.entries(FILES)) {
    mkdirSync(join(workspace, dirname(path)), { recursive: true });
    writeFileSync(join(workspace, path), content);
  }
  return execFileSync(SCRIPT, { cwd: workspace, input: changed.join('\n'), encoding: 'utf8' })
    .split('\n')
    .filter(Boolean);
}

afterEach(() => {
  for (const workspace of workspaces.splice(0)) rmSync(workspace, { recursive: true });
});

describe('pre-push-apps.sh', () => {
  it('leaves out an app that depends on the package and imports no changed module', () => {
    expect(listAppsReachedBy('packages/shared/text.ts')).toEqual(['pragma']);
  });

  it('adds the app with a changed file to the importers', () => {
    expect(listAppsReachedBy('packages/shared/text.ts', 'apps/talos/basket.ts')).toEqual([
      'pragma',
      'talos',
    ]);
  });

  it('reaches every app for a shared file no import traces', () => {
    expect(listAppsReachedBy('packages/shared/globals.d.ts')).toEqual(['pragma', 'talos']);
  });

  it('prints no app when neither an app nor the package changed', () => {
    expect(listAppsReachedBy('docs/setup.md')).toEqual([]);
  });
});
