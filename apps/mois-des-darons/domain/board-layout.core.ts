import type { BoardComponent, BoardContent } from './board.types';
import { INPUT_BOUNDS } from './input-bounds.core';

// @FollowsBlueprint core-decision
export function countCells(components: readonly Pick<BoardComponent, 'cells'>[]): number {
  return components.reduce((total, component) => total + component.cells, 0);
}

export function areComponentsStorable(
  components: readonly Pick<BoardComponent, 'id' | 'cells'>[],
): boolean {
  const hasRoom = countCells(components) <= INPUT_BOUNDS.boardCells.maximum;
  return hasRoom && new Set(components.map(({ id }) => id)).size === components.length;
}

export function isBoardComplete({ name, components }: BoardContent): boolean {
  return (
    name.trim().length >= INPUT_BOUNDS.boardNameLength.minimum &&
    countCells(components) >= INPUT_BOUNDS.boardCells.minimum
  );
}
