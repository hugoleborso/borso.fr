import { describe, expect, it } from 'vitest';
import { buildBars, buildNumber } from '../../../../test/board-content-utils';
import { findMove, type MoveStep, selectColumnCount } from './board-moves.core';

const PHONE = selectColumnCount(false);
const COMPUTER = selectColumnCount(true);

const small = (id: string) => buildNumber({ id });
const wide = (id: string) => buildBars({ id });
const large = (id: string) => buildBars({ id, cells: 4 });

function move(
  components: Parameters<typeof findMove>[0],
  id: string,
  step: MoveStep,
  columns: number,
): string | undefined {
  return findMove(components, id, step, columns)
    ?.map((component) => component.id)
    .join('');
}

// @FollowsBlueprint test-pure-unit
describe('selectColumnCount', () => {
  it('puts four cells a row on a wide screen, two on a phone', () => {
    expect([PHONE, COMPUTER]).toEqual([2, 4]);
  });
});

describe('findMove', () => {
  it('swaps two neighbours', () => {
    const board = [small('a'), small('b'), small('c')];
    expect(move(board, 'b', 1, PHONE)).toBe('acb');
    expect(move(board, 'b', -1, PHONE)).toBe('bac');
  });

  it('leads nowhere from an end of the board, or for a component it does not hold', () => {
    const board = [small('a'), small('b')];
    expect(move(board, 'a', -1, PHONE)).toBeUndefined();
    expect(move(board, 'b', 1, PHONE)).toBeUndefined();
    expect(move(board, 'z', 1, PHONE)).toBeUndefined();
  });

  it('skips an order that would leave the component where it stands', () => {
    const board = [wide('a'), small('b'), wide('c'), small('d')];
    expect(move(board, 'd', -1, PHONE)).toBe('adbc');
    expect(move([small('a'), wide('b'), small('c')], 'a', 1, PHONE)).toBe('bac');
  });

  it('finds the row where a wide component fits on each screen', () => {
    const board = [small('a'), wide('b'), small('c'), small('d')];
    expect(move(board, 'b', 1, PHONE)).toBe('acdb');
    expect(move(board, 'b', 1, COMPUTER)).toBe('acbd');
  });

  it('knows a computer puts the large components first', () => {
    const board = [small('a'), large('b'), small('c')];
    expect(move(board, 'a', 1, COMPUTER)).toBe('bca');
    expect(move(board, 'b', -1, COMPUTER)).toBeUndefined();
    const after = [small('a'), small('b'), wide('c'), large('d')];
    expect(move(after, 'b', 1, COMPUTER)).toBeUndefined();
    expect(move(after, 'c', -1, COMPUTER)).toBe('cabd');
    expect(move(board, 'b', -1, PHONE)).toBe('bac');
    expect(move([large('a'), large('b')], 'a', 1, COMPUTER)).toBe('ba');
  });

  it('moves around a large component', () => {
    const board = [large('a'), small('b'), small('c'), small('d')];
    expect(move(board, 'a', 1, PHONE)).toBe('bacd');
    expect(move(board, 'b', 1, COMPUTER)).toBe('acbd');
  });
});
