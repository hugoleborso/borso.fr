import { describe, expect, it } from 'vitest';
import { areComponentsStorable, countCells, isBoardComplete } from './board-layout.core';
import { COMPONENT_CELLS, type ComponentCells } from './board.types';
import { INPUT_BOUNDS } from './input-bounds.core';
import { buildText } from '../test/board-content-utils';

const PHONE = { columns: 2, rows: 4 };
const DESKTOP = { columns: 4, rows: 2 };
const FOOTPRINT: Readonly<Record<ComponentCells, { width: number; height: number }>> = {
  1: { width: 1, height: 1 },
  2: { width: 2, height: 1 },
  4: { width: 2, height: 2 },
};

function listArrangements(freeCells: number): readonly (readonly ComponentCells[])[] {
  return COMPONENT_CELLS.flatMap((cells) =>
    cells > freeCells
      ? []
      : [[cells], ...listArrangements(freeCells - cells).map((rest) => [cells, ...rest])],
  );
}

function canPlaceEveryComponent(
  arrangement: readonly ComponentCells[],
  { columns, rows }: typeof PHONE,
): boolean {
  const taken = new Set<string>();
  const listCovered = (row: number, column: number, cells: ComponentCells) =>
    Array.from({ length: FOOTPRINT[cells].height }, (_, down) =>
      Array.from({ length: FOOTPRINT[cells].width }, (__, right) => ({
        row: row + down,
        column: column + right,
      })),
    ).flat();
  return arrangement.every((cells) => {
    const firstFree = Array.from({ length: rows * columns }, (_, index) =>
      listCovered(Math.floor(index / columns), index % columns, cells),
    ).find((covered) =>
      covered.every(
        ({ row, column }) => row < rows && column < columns && !taken.has(`${row}:${column}`),
      ),
    );
    for (const { row, column } of firstFree ?? []) taken.add(`${row}:${column}`);
    return firstFree !== undefined;
  });
}

// @FollowsBlueprint test-pure-unit
describe('countCells', () => {
  it('adds up the cells each component takes', () => {
    expect(countCells([])).toBe(0);
    expect(countCells([{ cells: 4 }, { cells: 1 }, { cells: 2 }])).toBe(7);
  });

  it('is enough to know that a board fits both grids, the largest components first on a desktop', () => {
    const arrangements = listArrangements(INPUT_BOUNDS.boardCells.maximum);
    const lost = arrangements.filter(
      (arrangement) =>
        !canPlaceEveryComponent(arrangement, PHONE) ||
        !canPlaceEveryComponent(
          arrangement.toSorted((left, right) => Number(right === 4) - Number(left === 4)),
          DESKTOP,
        ),
    );
    expect(arrangements.length).toBeGreaterThan(100);
    expect(lost).toEqual([]);
  });
});

function buildThree(firstCells: ComponentCells) {
  return [
    { id: 'a', cells: firstCells },
    { id: 'b', cells: 4 },
    { id: 'c', cells: 2 },
  ] as const;
}

describe('areComponentsStorable', () => {
  it('takes a board up to its last free cell', () => {
    expect(areComponentsStorable([])).toBe(true);
    expect(areComponentsStorable(buildThree(2))).toBe(true);
    expect(areComponentsStorable(buildThree(4))).toBe(false);
  });

  it('refuses two components of one identifier', () => {
    expect(
      areComponentsStorable([
        { id: 'a', cells: 1 },
        { id: 'a', cells: 1 },
      ]),
    ).toBe(false);
  });
});

describe('isBoardComplete', () => {
  it('needs a name that is not blank and one component', () => {
    expect(isBoardComplete({ name: 'A', components: [buildText()] })).toBe(true);
    expect(isBoardComplete({ name: '  ', components: [buildText()] })).toBe(false);
    expect(isBoardComplete({ name: 'A', components: [] })).toBe(false);
  });
});
