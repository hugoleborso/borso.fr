import { describe, expect, it } from 'vitest';
import {
  listChangedStatements,
  listPathsToGrade,
  listSourcesOf,
  readDiff,
} from './changed-statements.core';

// @FollowsBlueprint test-pure-unit
describe('readDiff', () => {
  it.each([
    ['one line replaced', '@@ -4 +6 @@ function add', [{ first: 6, last: 6 }], true],
    ['lines added', '@@ -4,0 +5,3 @@', [{ first: 5, last: 7 }], false],
    [
      'lines removed, told by the lines around them',
      '@@ -4,2 +3,0 @@',
      [{ first: 3, last: 4 }],
      true,
    ],
    ['nothing', '', [], false],
  ])('reads %s', (_what, header, changed, hasRemovedLines) => {
    expect(readDiff(header)).toEqual({ changed, hasRemovedLines });
  });

  it('reads every hunk, and removes nothing unless one of them does', () => {
    const { changed, hasRemovedLines } = readDiff('@@ -1,0 +2 @@\n+one\n@@ -8 +10 @@\n-two\n+2\n');
    expect(changed).toEqual([
      { first: 2, last: 2 },
      { first: 10, last: 10 },
    ]);
    expect(hasRemovedLines).toBe(true);
  });

  it('takes no line of the code for a header', () => {
    expect(readDiff("+const header = '@@ -1 +1 @@';").changed).toEqual([]);
  });
});

describe('listChangedStatements', () => {
  const SOURCE = [
    'const LIMIT = 3;',
    '',
    'export function isFull(count: number): boolean {',
    '  return count >= LIMIT;',
    '}',
    '',
    'export const label = `a',
    'b`;',
  ].join('\n');

  it.each([
    ['the first line', { first: 1, last: 1 }, [{ first: 1, last: 1 }]],
    ['the body of a function', { first: 4, last: 4 }, [{ first: 3, last: 5 }]],
    ['the first line of a function', { first: 3, last: 3 }, [{ first: 3, last: 5 }]],
    ['the last line of a function', { first: 5, last: 5 }, [{ first: 3, last: 5 }]],
    ['the end of a text', { first: 8, last: 8 }, [{ first: 7, last: 8 }]],
    ['a blank line', { first: 6, last: 6 }, []],
    [
      'two statements',
      { first: 2, last: 7 },
      [
        { first: 3, last: 5 },
        { first: 7, last: 8 },
      ],
    ],
  ])('gives the whole statements around %s', (_what, changed, statements) => {
    expect(listChangedStatements('full.core.ts', SOURCE, [changed])).toEqual(statements);
  });

  it('gives nothing when nothing changed', () => {
    expect(listChangedStatements('full.core.ts', SOURCE, [])).toEqual([]);
  });
});

const FILES = new Set([
  'a/price.core.ts',
  'a/price.sales.core.ts',
  'a/tax.hook.tsx',
  'a/tax.sales.hook.tsx',
]);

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
