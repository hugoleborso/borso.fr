import type { ComponentCells } from '@domain/board.types';

const CLASS_BY_CELLS: Readonly<Record<ComponentCells, string>> = {
  1: '',
  2: 'col-span-2',
  4: 'col-span-2 row-span-2 wide-board:-order-1',
};

// @FollowsBlueprint core-lookup-table
export function selectCellsClass(cells: ComponentCells): string {
  return CLASS_BY_CELLS[cells];
}
