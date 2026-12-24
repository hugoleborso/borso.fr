import type { BoardComponent } from './board.types';

// @FollowsBlueprint core-decision
export function countCells(components: readonly Pick<BoardComponent, 'cells'>[]): number {
  return components.reduce((total, component) => total + component.cells, 0);
}
