import { describe, expect, it } from 'vitest';
import { listPathsToGrade, listSourcesOf, listTestsOf } from './tested-sources.core';

const FILES = new Set([
  'a/price.core.ts',
  'a/price.sales.core.ts',
  'a/tax.hook.tsx',
  'a/tax.sales.hook.tsx',
]);

// @FollowsBlueprint test-pure-unit
describe('listSourcesOf', () => {
  it.each([
    ['its own test', 'a/price.core.test.ts', ['a/price.core.ts']],
    ['a test that draws a page', 'a/tax.hook.test.tsx', ['a/tax.hook.tsx']],
    ['a part split from its test', 'a/price.games.core.test.ts', ['a/price.core.ts']],
    ['the test of a source beside it', 'a/price.sales.core.test.ts', ['a/price.sales.core.ts']],
    ['the test of a page beside it', 'a/tax.sales.hook.test.tsx', ['a/tax.sales.hook.tsx']],
    ['the test of another layer', 'a/price.games.utils.test.ts', []],
    ['the test of a longer name', 'a/old-price.core.test.ts', []],
    ['a file that is no test', 'a/price.core.ts', []],
    ['a copy of its test', 'a/price.core.test.ts.orig', []],
    ['the test of a source that is gone', 'a/cost.core.test.ts', []],
  ])('finds the source of %s', (_what, file, sources) => {
    expect(listSourcesOf(file, FILES)).toEqual(sources);
  });
});

describe('listTestsOf', () => {
  const TESTS = [
    'a/price.core.test.ts',
    'a/price.games.core.test.ts',
    'a/price.sales.core.test.ts',
    'a/tax.hook.test.tsx',
  ];
  const TREE = new Set([...FILES, ...TESTS]);

  it.each([
    ['its test and the part split from it', ['a/price.core.ts'], TESTS.slice(0, 2)],
    ['the test of a page', ['a/tax.hook.tsx'], ['a/tax.hook.test.tsx']],
    ['the tests of two sources', ['a/price.sales.core.ts', 'a/tax.hook.tsx'], TESTS.slice(2)],
    ['nothing for a source without a test', ['a/tax.sales.hook.tsx'], []],
  ])('names %s', (_what, sources, tests) => {
    expect(listTestsOf(sources, TREE)).toEqual(tests);
  });
});

describe('listPathsToGrade', () => {
  const PRICE_TEST = 'a/price.core.test.ts';
  const SALES_TEST = 'a/price.sales.core.test.ts';

  it.each([
    [
      'every change and its source, with no path given',
      [],
      [PRICE_TEST, 'a/price.core.ts', 'b/x.ts'],
    ],
    ['the changes under a folder', ['a'], [PRICE_TEST, 'a/price.core.ts']],
    ['the source given by its path', ['a/price.core.ts'], [PRICE_TEST, 'a/price.core.ts']],
    ['the test given by its path', [PRICE_TEST], [PRICE_TEST, 'a/price.core.ts']],
    ['the changes under two paths', ['b', PRICE_TEST], [PRICE_TEST, 'a/price.core.ts', 'b/x.ts']],
    ['nothing under a folder whose name only starts alike', ['a/pri'], []],
  ])('keeps %s', (_what, scopes, paths) => {
    expect(listPathsToGrade([PRICE_TEST, 'b/x.ts'], scopes, FILES)).toEqual(paths);
  });

  it('leaves out the test of a source beside the one given', () => {
    expect(listPathsToGrade([SALES_TEST], ['a/price.core.ts'], FILES)).toEqual([]);
  });
});
