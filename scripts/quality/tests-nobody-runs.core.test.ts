import { describe, expect, it } from 'vitest';
import {
  isVitestConfiguration,
  listConfigurationsNear,
  listSuiteConfigurations,
  listTestFiles,
  listTestsNobodyRuns,
} from './tests-nobody-runs.core';

const ROOT = 'vitest.config.ts';
const PRAGMA = 'apps/pragma/vitest.config.ts';
const PRAGMA_BROWSER = 'apps/pragma/vitest.browser.config.ts';
const SHARED = 'packages/shared/vitest.config.ts';
const CONFIGURATIONS = [ROOT, PRAGMA, PRAGMA_BROWSER, SHARED];

describe('the configurations that run tests', () => {
  it('leaves out the mutation runs, the shared time limit and every other file', () => {
    expect(
      listSuiteConfigurations([
        ...CONFIGURATIONS,
        'apps/pragma/vitest.mutation.config.ts',
        'apps/pragma/vitest.timeout.config.ts',
        'apps/pragma/vite.config.ts',
        'apps/pragma/my-vitest.config.ts',
        'apps/pragma/vitest.config.ts.md',
      ]),
    ).toEqual(CONFIGURATIONS);
  });

  it('counts the mutation one as a configuration, because a workspace may take its tests from it', () => {
    expect(isVitestConfiguration('packages/shared/vitest.mutation.config.ts')).toBe(true);
    expect(isVitestConfiguration('packages/shared/vite.config.ts')).toBe(false);
  });

  it.each([
    ['apps/pragma/site/src/a.test.ts', [ROOT, PRAGMA, PRAGMA_BROWSER]],
    ['packages/shared/forms/a.test.tsx', [ROOT, SHARED]],
    ['scripts/a.test.ts', [ROOT]],
    ['apps/pragma-two/a.test.ts', [ROOT]],
  ])('reads for %s those of its workspace and of the root', (path, expected) => {
    expect(listConfigurationsNear(path, CONFIGURATIONS)).toEqual(expected);
  });

  it('reads the nearest workspace when one sits in another', () => {
    expect(
      listConfigurationsNear('a/b/c.test.ts', ['a/vitest.config.ts', 'a/b/vitest.config.ts']),
    ).toEqual(['a/b/vitest.config.ts']);
  });
});

describe('the test files', () => {
  it.each(['a.test.ts', 'a.test.tsx', 'a.test.js', 'a.hook.test.mts', 'a.test.cjs'])(
    'counts %s',
    (path) => {
      expect(listTestFiles([path])).toEqual([path]);
    },
  );

  it.each(['a.test.ts.snap', 'a.test-utils.ts', 'atest.ts', 'a.ts'])('leaves out %s', (path) => {
    expect(listTestFiles([path])).toEqual([]);
  });

  it('names those no configuration runs, in order', () => {
    expect(
      listTestsNobodyRuns(['c.test.ts', 'a.test.ts', 'b.test.ts'], new Set(['a.test.ts'])),
    ).toEqual(['b.test.ts', 'c.test.ts']);
  });
});
