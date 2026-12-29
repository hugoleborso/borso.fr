import { describe, expect, it } from 'vitest';
import {
  describeRepeatedModule,
  listRepeatedModules,
  readTrackedFiles,
  type TrackedFile,
} from './repeated-module.core';

const PRAGMA = 'apps/pragma/api/src/logging/logging.adapter.ts';
const COPY = 'apps/ninth/api/src/logging/logging.adapter.ts';
const SHARED = 'packages/shared/logging/logging.adapter.ts';
const BEHAVIOUR = 'export function log(): void {}';

function held(path: string, contentId = 'a1'): TrackedFile {
  return { path, contentId };
}

function readBehaviour(): string {
  return BEHAVIOUR;
}

// @FollowsBlueprint test-pure-unit
describe('readTrackedFiles', () => {
  it('reads the content id of each source file of the index, and leaves the other files out', () => {
    const index = [
      `100644 a1 0\t${PRAGMA}`,
      '100644 b2 0\tapps/pragma/site/index.html',
      '100755 c3 0\tapps/pragma/stryker.config.js',
      '100644 d4 0\tapps/pragma/notes.ts.md',
      '',
    ].join('\0');

    expect(readTrackedFiles(index)).toEqual([
      held(PRAGMA),
      held('apps/pragma/stryker.config.js', 'c3'),
    ]);
  });
});

describe('listRepeatedModules', () => {
  it('refuses an added file identical to the one of another application', () => {
    expect(listRepeatedModules([COPY], [held(PRAGMA), held(COPY)], readBehaviour)).toEqual([
      { path: COPY, heldBy: [PRAGMA] },
    ]);
  });

  it('refuses an added file that repeats a module of packages/shared', () => {
    expect(listRepeatedModules([COPY], [held(SHARED), held(COPY)], readBehaviour)).toEqual([
      { path: COPY, heldBy: [SHARED] },
    ]);
  });

  it('passes a file whose content nobody else holds', () => {
    expect(listRepeatedModules([COPY], [held(PRAGMA, 'b2'), held(COPY)], readBehaviour)).toEqual(
      [],
    );
  });

  it('refuses a file copied from the API of an application to its site', () => {
    const site = 'apps/ninth/site/src/logging.adapter.ts';

    expect(listRepeatedModules([site], [held(site), held(COPY)], readBehaviour)).toEqual([
      { path: site, heldBy: [COPY] },
    ]);
  });

  it('passes two identical files of one side of an application', () => {
    const sibling = 'apps/ninth/api/src/other/logging.adapter.ts';

    expect(listRepeatedModules([COPY], [held(sibling), held(COPY)], readBehaviour)).toEqual([]);
  });

  it('passes a file added outside the folders of an application, where a tool wants its own', () => {
    const config = 'apps/ninth/vitest.config.ts';
    const tracked = [held('apps/pragma/vitest.config.ts'), held(config), held(SHARED)];

    expect(listRepeatedModules([config, SHARED], tracked, readBehaviour)).toEqual([]);
  });

  it('passes an added path the index does not hold', () => {
    expect(listRepeatedModules([COPY], [held(PRAGMA)], readBehaviour)).toEqual([]);
  });

  it.each([
    ['refuses', 'class Log {}', 1],
    ['refuses', 'export const log = () => 1;', 1],
    ['refuses, though it is a table of data,', '// Limits.\nexport const LIMITS = { a: 1 };', 1],
    [
      'refuses, though it is a table that imports from a package,',
      "import type { ParseKeys } from 'i18next';\nexport const WORDS = { a: 'b' };",
      1,
    ],
    ['passes', "import {\n  A,\n} from '../a';\nexport const WORDS = { a: A };", 0],
    ['passes', "import { A } from '@domain/a.core';\nexport const WORDS = { a: A };", 0],
    [
      'passes, because it imports its application through an alias,',
      "import { A } from '@site/lib/a';\nexport const WORDS = { a: A };",
      0,
    ],
    [
      'passes, because it imports its application through an alias,',
      "import { A } from '@api/a';\nexport const WORDS = { a: A };",
      0,
    ],
    [
      'passes, because it imports its application through an alias,',
      "import { A } from '@/a';\nexport const WORDS = { a: A };",
      0,
    ],
    ['passes', "import { app } from './app';\nexport const handler = handle(app);", 0],
    ['passes', "import './start';\nstart({ app: 'x' });", 0],
    ['passes', 'type Subclass = Functional;', 0],
  ])('%s the repeated file %j', (_verdict, text, count) => {
    expect(listRepeatedModules([COPY], [held(PRAGMA), held(COPY)], () => text)).toHaveLength(count);
  });
});

describe('describeRepeatedModule', () => {
  it('names the holders and says to move the module', () => {
    expect(describeRepeatedModule({ path: COPY, heldBy: [PRAGMA, 'apps/talos/x/y.ts'] })).toBe(
      `${COPY} is identical to ${PRAGMA}, apps/talos/x/y.ts. Move it to packages/shared, export it there, and import it from each application. What belongs to one application, such as its name, is passed as an argument.`,
    );
  });

  it('sends a copy between the two sides of one application to its domain folder', () => {
    const site = 'apps/ninth/site/src/logging.adapter.ts';

    const other = 'apps/ninth/infra/logging.adapter.ts';

    expect(describeRepeatedModule({ path: site, heldBy: [COPY, other] })).toBe(
      `${site} is identical to ${COPY}, ${other}. Move it to apps/ninth/domain, and import it from there on both sides.`,
    );
  });

  it('sends a copy that a second application holds too to packages/shared', () => {
    const site = 'apps/ninth/site/src/logging.adapter.ts';

    expect(describeRepeatedModule({ path: site, heldBy: [COPY, PRAGMA] })).toContain(
      'Move it to packages/shared',
    );
  });

  it('says to import a module packages/shared already holds', () => {
    expect(describeRepeatedModule({ path: COPY, heldBy: [PRAGMA, SHARED] })).toBe(
      `${COPY} is identical to ${PRAGMA}, ${SHARED}. Delete it and import the one of packages/shared.`,
    );
  });
});
