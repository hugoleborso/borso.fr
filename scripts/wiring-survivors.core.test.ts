import { describe, expect, it } from 'vitest';
import { listUngradedWires, listUnnoticedWires } from './wiring-survivors.core.ts';

const SOURCE = ['<Panel', '  isOpen={isOpen}', '  onClose={close}', '/>', '  <Sheet />'].join('\n');

const NOT_CALLED = '(no test calls it)';

function mutant(
  status: string,
  start: readonly number[],
  end: readonly number[],
  coveredBy?: readonly string[],
) {
  const [startLine = 0, startColumn = 0] = start;
  const [endLine = 0, endColumn = 0] = end;
  return {
    mutatorName: 'Wiring',
    status,
    location: {
      start: { line: startLine, column: startColumn },
      end: { line: endLine, column: endColumn },
    },
    ...(coveredBy === undefined ? {} : { coveredBy }),
  };
}

function chain(line: number, column: number) {
  return { ...mutant('Survived', [1, 1], [line, column], ['a']), mutatorName: 'Link' };
}

function wrapInAFile(mutants: readonly ReturnType<typeof mutant>[]) {
  return { 'site/src/Page.tsx': { source: SOURCE, mutants } };
}

function listFor(...mutants: ReturnType<typeof mutant>[]): readonly string[] {
  return listUnnoticedWires(wrapInAFile(mutants), {});
}

// @FollowsBlueprint test-pure-unit
describe('listUnnoticedWires', () => {
  it('names the line of each wire no test noticed, in the order of the file', () => {
    expect(
      listFor(
        mutant('NoCoverage', [3, 12], [3, 17]),
        mutant('NoCoverage', [2, 11], [2, 17]),
        mutant('Killed', [5, 3], [5, 12]),
      ),
    ).toEqual([
      `site/src/Page.tsx:2  isOpen={isOpen}  ${NOT_CALLED}`,
      `site/src/Page.tsx:3  onClose={close}  ${NOT_CALLED}`,
    ]);
  });

  it('says how many tests run a wire and pass without it', () => {
    expect(listFor(mutant('Survived', [2, 11], [2, 17], ['a', 'b']))).toEqual([
      'site/src/Page.tsx:2  isOpen={isOpen}  (2 test(s) call it and pass without it)',
    ]);
  });

  it('says that a wire read once at load was graded by every test', () => {
    expect(listFor(mutant('Survived', [2, 11], [2, 17]))).toEqual([
      'site/src/Page.tsx:2  isOpen={isOpen}  (it runs at load, and every test passes without it)',
    ]);
  });

  it('names a line once when several of its wires go unnoticed, with the first of them', () => {
    expect(
      listFor(
        mutant('Survived', [2, 11], [2, 17], ['a']),
        mutant('Survived', [2, 11], [2, 17], ['a']),
        mutant('NoCoverage', [2, 3], [2, 5]),
      ),
    ).toEqual([`site/src/Page.tsx:2  isOpen={isOpen}  ${NOT_CALLED}`]);
  });

  it.each([
    ['inside', [1, 1], [4, 3], ['1  <Panel']],
    ['that starts where it does', [2, 11], [4, 3], ['2  isOpen={isOpen}']],
    ['that ends where it does', [1, 1], [2, 17], ['1  <Panel']],
    ['that ends before it does', [1, 1], [2, 16], ['1  <Panel', '2  isOpen={isOpen}']],
    ['that starts after it does', [2, 12], [4, 3], ['2  isOpen={isOpen}']],
  ])('leaves out a wire of an unnoticed element %s', (_where, start, end, lines) => {
    expect(
      listFor(mutant('NoCoverage', [2, 11], [2, 17]), mutant('NoCoverage', start, end)),
    ).toEqual(lines.map((line) => `site/src/Page.tsx:${line}  ${NOT_CALLED}`));
  });

  it('keeps a wire whose element is noticed', () => {
    expect(
      listFor(mutant('NoCoverage', [2, 11], [2, 17]), mutant('Killed', [1, 1], [4, 3])),
    ).toEqual([`site/src/Page.tsx:2  isOpen={isOpen}  ${NOT_CALLED}`]);
  });
});

describe('listUnnoticedWires, for a call chained on another', () => {
  const path = 'api/src/a.repository.ts';
  const source = 'from(t)\n  .where(isOpen)\n  .limit(\n    c,\n  )';
  const files = { [path]: { source, mutants: [chain(5, 4), chain(2, 17)] } };

  it('names each call by its own line, and hides none of them in the next', () => {
    const ownStarts = {
      'link 1:0-5:3': { line: 3, column: 3 },
      'link 1:0-2:16': { line: 2, column: 3 },
    };

    expect(listUnnoticedWires(files, { [path]: ownStarts })).toEqual([
      `${path}:2  .where(isOpen)  (1 test(s) call it and pass without it)`,
      `${path}:3  .limit(  (1 test(s) call it and pass without it)`,
    ]);
  });

  it('keeps the start of the chain when the place of the call is not known', () => {
    expect(listUnnoticedWires(files, {})).toEqual([
      `${path}:1  from(t)  (1 test(s) call it and pass without it)`,
    ]);
  });

  it('leaves another cut of the same code at its start', () => {
    const value = { ...chain(2, 17), mutatorName: 'Wiring' };
    const wires = { [path]: { 'link 1:0-2:16': { line: 2, column: 3 } } };

    expect(listUnnoticedWires({ [path]: { source, mutants: [value] } }, wires)).toEqual([
      `${path}:1  from(t)  (1 test(s) call it and pass without it)`,
    ]);
  });

  it('hides what a dropped call holds in its brackets', () => {
    const inside = mutant('Survived', [4, 5], [4, 6], ['a']);
    const wires = { [path]: { 'link 1:0-5:3': { line: 3, column: 3 } } };

    expect(
      listUnnoticedWires({ [path]: { source, mutants: [chain(5, 4), inside] } }, wires),
    ).toEqual([`${path}:3  .limit(  (1 test(s) call it and pass without it)`]);
  });
});

describe('listUngradedWires', () => {
  it('names a cut that no verdict came back for, and never reads it as held', () => {
    expect(
      listUngradedWires(
        wrapInAFile([
          mutant('Timeout', [2, 11], [2, 17]),
          mutant('RuntimeError', [3, 12], [3, 17]),
          mutant('Killed', [1, 1], [4, 3]),
          mutant('Survived', [5, 3], [5, 12]),
          mutant('NoCoverage', [5, 3], [5, 12]),
        ]),
        {},
      ),
    ).toEqual([
      'site/src/Page.tsx:2  isOpen={isOpen}  (Timeout)',
      'site/src/Page.tsx:3  onClose={close}  (RuntimeError)',
    ]);
  });
});
