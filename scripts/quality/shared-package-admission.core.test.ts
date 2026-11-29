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

describe('readExportedSpecifiers', () => {
  it('names each export of the manifest as an app imports it', () => {
    expect(readExportedSpecifiers(MANIFEST)).toStrictEqual([STORAGE, CONFLICT_ABORT]);
  });

  it('names the package root as the package itself', () => {
    expect(
      readExportedSpecifiers(JSON.stringify({ exports: { '.': './index.ts' } })),
    ).toStrictEqual(['@borso/shared']);
  });

  it('refuses a manifest whose exports are not a map of paths', () => {
    expect(() => readExportedSpecifiers(JSON.stringify({ exports: './index.ts' }))).toThrow();
  });
});

describe('readImportedSpecifiers', () => {
  it('reads static, type-only, side-effect and dynamic imports and re-exports', () => {
    const text = [
      "import { a } from 'first';",
      'import type { B } from "second";',
      "import 'third';",
      "const later = await import('fourth');",
      "export { c } from 'fifth';",
    ].join('\n');
    expect([...readImportedSpecifiers(text)]).toStrictEqual([
      'first',
      'second',
      'third',
      'fourth',
      'fifth',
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
      selectUnderusedModules(
        [STORAGE],
        [
          { app: 'pragma', text: importing(STORAGE) },
          { app: 'talos', text: importing(STORAGE) },
        ],
      ),
    ).toStrictEqual([]);
  });

  it('refuses a module only one app imports, however many of its files do', () => {
    expect(
      selectUnderusedModules(
        [STORAGE, CONFLICT_ABORT],
        [
          { app: 'talos', text: importing(CONFLICT_ABORT) },
          { app: 'talos', text: importing(CONFLICT_ABORT) },
          { app: 'pragma', text: importing(STORAGE) },
          { app: 'talos', text: importing(STORAGE) },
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
        [
          { app: 'talos', text: importing(STORAGE) },
          { app: 'banana-rush', text: importing(`${STORAGE}-other`) },
        ],
      ),
    ).toStrictEqual([{ specifier: STORAGE, importingApps: ['talos'] }]);
  });
});

describe('describeUnderusedModule', () => {
  it('names the one app that imports the module', () => {
    expect(describeUnderusedModule({ specifier: STORAGE, importingApps: ['talos'] })).toBe(
      `${STORAGE} is imported by only talos. A module enters packages/shared once 2 apps ` +
        'import it outside their tests; move it back into the app that uses it, or remove it.',
    );
  });

  it('says when no app imports the module', () => {
    expect(describeUnderusedModule({ specifier: STORAGE, importingApps: [] })).toContain(
      'is imported by no app.',
    );
  });
});
