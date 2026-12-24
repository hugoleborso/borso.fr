import { COMPONENT_CELLS } from '@domain/board.types';
import { describe, expect, it } from 'vitest';
import { selectCellsClass } from './board-cells.core';

// @FollowsBlueprint test-exhaustive-domain
describe('selectCellsClass', () => {
  it('puts a component of 4 cells first on a desktop, so any board of 8 cells fits both grids', () => {
    expect(COMPONENT_CELLS.map(selectCellsClass)).toEqual([
      '',
      'col-span-2',
      'col-span-2 row-span-2 wide-board:-order-1',
    ]);
  });
});
