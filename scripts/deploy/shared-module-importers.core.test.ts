import { describe, expect, it } from 'vitest';
import { mapSpecifiers, selectAppsReachedBy } from './shared-module-importers.core';

const SHARED = {
  specifierByPath: mapSpecifiers('@borso/shared', {
    './random/dice': './random/dice.utils.ts',
    './random/dice-table': './random/dice-table.core.ts',
    './build/setup': './build/setup.js',
    './server/reader': { site: null, default: './server/reader.ts' },
  }),
  sources: [
    { path: 'random/dice.utils.ts', text: "import { seed } from './inner/seed';" },
    { path: 'random/dice-table.core.ts', text: "import { roll } from './dice.utils';" },
    { path: 'random/inner/seed.ts', text: 'export const seed = 1;' },
    { path: 'random/dice.utils.test.ts', text: "import { alone } from '../alone';" },
    { path: 'build/setup.js', text: "await import('../build/late');" },
    { path: 'build/late.ts', text: '' },
    { path: 'alone.ts', text: '' },
    { path: 'server/reader.ts', text: '' },
  ],
};

const APPS = [
  { app: 'table', path: 'a.ts', text: "import { print } from '@borso/shared/random/dice-table';" },
  { app: 'game', path: 'b.ts', text: "import { roll } from '@borso/shared/random/dice';" },
  { app: 'game', path: 'c.ts', text: "import { read } from '@borso/shared/server/reader';" },
  { app: 'site', path: 'vitest.config.ts', text: 'setupFiles: ["@borso/shared/build/setup"]' },
];
const EVERY_APP = ['game', 'site', 'table'];

// @FollowsBlueprint test-pure-unit
describe('selectAppsReachedBy', () => {
  it.each([
    ['a module, and the modules that import it', ['random/dice.utils.ts'], ['game', 'table']],
    ['a module nothing in the package imports', ['random/dice-table.core.ts'], ['table']],
    ['a module the sites cannot import', ['server/reader.ts'], ['game']],
    ['a file only the package imports', ['random/inner/seed.ts'], ['game', 'table']],
    ['a module a configuration names, imported late', ['build/late.ts'], ['site']],
    ['two modules', ['random/dice-table.core.ts', 'build/setup.js'], ['site', 'table']],
    ['a test alone', ['random/dice.utils.test.ts'], []],
    ['the manifest', ['package.json'], EVERY_APP],
    ['a module that is gone', ['random/gone.ts'], EVERY_APP],
    ['a file only a test imports', ['alone.ts'], EVERY_APP],
    ['a module and the manifest', ['build/setup.js', 'package.json'], EVERY_APP],
  ])('names the apps that import %s', (_what, changed, apps) => {
    expect(selectAppsReachedBy(changed, SHARED, APPS)).toEqual(apps);
  });
});
