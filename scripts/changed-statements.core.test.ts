import { describe, expect, it } from 'vitest';
import { listChangedStatements, readDiff } from './changed-statements.core';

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
    ['the first line removed', '@@ -1 +0,0 @@', [{ first: 1, last: 1 }], true],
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
