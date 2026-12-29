import { describe, expect, it } from 'vitest';
import { listUnnoticedWires } from './wiring-survivors.core.ts';

const SOURCE = ['<Panel', '  isOpen={isOpen}', '  onClose={close}', '/>', '  <Sheet />'].join('\n');

function mutant(status: string, start: readonly number[], end: readonly number[]) {
  const [startLine = 0, startColumn = 0] = start;
  const [endLine = 0, endColumn = 0] = end;
  return {
    status,
    location: {
      start: { line: startLine, column: startColumn },
      end: { line: endLine, column: endColumn },
    },
  };
}

function listFor(...mutants: ReturnType<typeof mutant>[]): readonly string[] {
  return listUnnoticedWires({ 'site/src/Page.tsx': { source: SOURCE, mutants } });
}

// @FollowsBlueprint test-pure-unit
describe('listUnnoticedWires', () => {
  it('names the line of each wire no test noticed, in the order of the file', () => {
    expect(
      listFor(
        mutant('NoCoverage', [3, 12], [3, 17]),
        mutant('Survived', [2, 11], [2, 17]),
        mutant('Killed', [5, 3], [5, 12]),
      ),
    ).toEqual(['site/src/Page.tsx:2  isOpen={isOpen}', 'site/src/Page.tsx:3  onClose={close}']);
  });

  it('names a line once when several of its wires go unnoticed', () => {
    expect(
      listFor(
        mutant('Survived', [2, 11], [2, 17]),
        mutant('Survived', [2, 11], [2, 17]),
        mutant('Survived', [2, 3], [2, 5]),
      ),
    ).toEqual(['site/src/Page.tsx:2  isOpen={isOpen}']);
  });

  it.each([
    ['inside', [1, 1], [4, 3], ['1  <Panel']],
    ['that starts where it does', [2, 11], [4, 3], ['2  isOpen={isOpen}']],
    ['that ends where it does', [1, 1], [2, 17], ['1  <Panel']],
    ['that ends before it does', [1, 1], [2, 16], ['1  <Panel', '2  isOpen={isOpen}']],
    ['that starts after it does', [2, 12], [4, 3], ['2  isOpen={isOpen}']],
  ])('leaves out a wire of an unnoticed element %s', (_where, start, end, lines) => {
    expect(listFor(mutant('Survived', [2, 11], [2, 17]), mutant('Survived', start, end))).toEqual(
      lines.map((line) => `site/src/Page.tsx:${line}`),
    );
  });

  it('keeps a wire whose element is noticed', () => {
    expect(listFor(mutant('Survived', [2, 11], [2, 17]), mutant('Killed', [1, 1], [4, 3]))).toEqual(
      ['site/src/Page.tsx:2  isOpen={isOpen}'],
    );
  });
});
