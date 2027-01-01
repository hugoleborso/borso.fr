import { describe, expect, it } from 'vitest';
import {
  describeUnderusedModule,
  MINIMUM_IMPORTING_APPS,
  readExportedSpecifiers,
  readImportedSpecifiers,
  selectUnderusedModules,
} from './shared-package-admission.core';

const STORAGE = '@borso/shared/persistence/browser/browser-storage';
const CONFLICT_ABORT = '@borso/shared/persistence/database/conflict-abort';

const MANIFEST = JSON.stringify({
  name: '@borso/shared',
  exports: {
    './persistence/browser/browser-storage': './persistence/browser/browser-storage.adapter.ts',
    './persistence/database/conflict-abort': './persistence/database/conflict-abort.core.ts',
  },
});

function importing(specifier: string): string {
  return `import { anything } from '${specifier}';\n`;
}

function sourceIn(app: string, specifier: string, path = `apps/${app}/site/src/lib/x.adapter.ts`) {
  return { app, path, text: importing(specifier) };
}

describe('readExportedSpecifiers', () => {
  it('names each export of the manifest as an app imports it', () => {
    expect(readExportedSpecifiers(MANIFEST)).toStrictEqual([STORAGE, CONFLICT_ABORT]);
  });

  it('names the package root as the package itself', () => {
    expect(
      readExportedSpecifiers(JSON.stringify({ exports: { '.': './index.ts' } })),
    ).toStrictEqual(['@borso/shared']);
  });

  it('names an export that is closed to the sites', () => {
    const closed = { './platform/wide-event': { site: null, default: './wide-event.core.ts' } };
    expect(readExportedSpecifiers(JSON.stringify({ exports: closed }))).toStrictEqual([
      '@borso/shared/platform/wide-event',
    ]);
  });

  it('refuses a manifest whose exports are not a map of paths', () => {
    expect(() => readExportedSpecifiers(JSON.stringify({ exports: './index.ts' }))).toThrow();
  });
});

describe('readImportedSpecifiers', () => {
  it('reads static, type-only, side-effect and dynamic imports, re-exports and Vitest setup files', () => {
    const text = [
      "import { a } from 'first';",
      'import type { B } from "second";',
      "import 'third';",
      "const later = await import('fourth');",
      "export { c } from 'fifth';",
      "setupFiles:  [\n  'sixth',\n  'seventh',\n], name: 'core',",
    ].join('\n');
    expect([...readImportedSpecifiers(text)]).toStrictEqual([
      'first',
      'second',
      'third',
      'fourth',
      'fifth',
      'sixth',
      'seventh',
    ]);
  });

  it('reads nothing from a file that imports nothing', () => {
    expect(readImportedSpecifiers('const count = 1;').size).toBe(0);
  });
});

describe('selectUnderusedModules', () => {
  it('admits a module two apps import', () => {
    expect(MINIMUM_IMPORTING_APPS).toBe(2);
    expect(
      selectUnderusedModules([STORAGE], [sourceIn('pragma', STORAGE), sourceIn('talos', STORAGE)]),
    ).toStrictEqual([]);
  });

  it('refuses a module only one app imports, however many of its files do', () => {
    expect(
      selectUnderusedModules(
        [STORAGE, CONFLICT_ABORT],
        [
          sourceIn('talos', CONFLICT_ABORT),
          sourceIn('talos', CONFLICT_ABORT),
          sourceIn('pragma', STORAGE),
          sourceIn('talos', STORAGE),
        ],
      ),
    ).toStrictEqual([{ specifier: CONFLICT_ABORT, importingApps: ['talos'] }]);
  });

  it('refuses a module no app imports', () => {
    expect(selectUnderusedModules([STORAGE], [])).toStrictEqual([
      { specifier: STORAGE, importingApps: [] },
    ]);
  });

  it('counts only the apps that import the module itself', () => {
    expect(
      selectUnderusedModules(
        [STORAGE],
        [sourceIn('talos', STORAGE), sourceIn('banana-rush', `${STORAGE}-other`)],
      ),
    ).toStrictEqual([{ specifier: STORAGE, importingApps: ['talos'] }]);
  });
  it('refuses a module whose second app imports it only from a test file', () => {
    expect(
      selectUnderusedModules(
        [STORAGE],
        [
          sourceIn('talos', STORAGE),
          sourceIn('pragma', STORAGE, 'apps/pragma/site/src/lib/x.adapter.test.ts'),
        ],
      ),
    ).toStrictEqual([{ specifier: STORAGE, importingApps: ['talos'] }]);
  });
  it('admits a test helper two apps import from their test files, which nothing else may import', () => {
    const helper = '@borso/shared/styles/class-length.test-utils';
    const listTestsOf = (apps: readonly string[]) =>
      apps.map((app) => sourceIn(app, helper, `apps/${app}/site/src/small-window.test.tsx`));
    expect(selectUnderusedModules([helper], listTestsOf(['talos', 'pragma']))).toStrictEqual([]);
    expect(selectUnderusedModules([helper], listTestsOf(['talos']))).toStrictEqual([
      { specifier: helper, importingApps: ['talos'] },
    ]);
  });
  it('admits a module two apps import from their shared test helpers', () => {
    expect(
      selectUnderusedModules(
        [STORAGE],
        [
          sourceIn('talos', STORAGE, 'apps/talos/test/database-utils.ts'),
          sourceIn('banana-rush', STORAGE, 'apps/banana-rush/test/database-utils.ts'),
        ],
      ),
    ).toStrictEqual([]);
  });
});

describe('describeUnderusedModule', () => {
  it('names the one app that imports the module', () => {
    expect(describeUnderusedModule({ specifier: STORAGE, importingApps: ['talos'] })).toBe(
      `${STORAGE} is imported by only talos. A module enters packages/shared once 2 apps ` +
        'import it, and only a .test-utils module counts their test files; move it back into the app that uses it, or remove it.',
    );
  });

  it('says when no app imports the module', () => {
    expect(describeUnderusedModule({ specifier: STORAGE, importingApps: [] })).toContain(
      'is imported by no app.',
    );
  });
});
