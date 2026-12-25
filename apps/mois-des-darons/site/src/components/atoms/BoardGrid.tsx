import type { ComponentCells } from '@domain/board.types';
import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { selectCellsClass } from './board-cells.core';

interface GridTile {
  readonly id: string;
  readonly cells: ComponentCells;
  readonly content: ReactNode;
}

interface BoardGridProps {
  readonly tiles: readonly GridTile[];
}

// @FollowsBlueprint atom-plain
export function BoardGrid({ tiles }: BoardGridProps) {
  return (
    <ul className="grid min-h-0 flex-1 basis-0 grid-flow-dense grid-cols-2 grid-rows-[repeat(4,minmax(0,1fr))] gap-1.5 px-2.5 pb-2.5 wide-board:grid-cols-4 wide-board:grid-rows-[repeat(2,minmax(0,1fr))] lg:gap-2.5 lg:px-0 lg:pb-0">
      {tiles.map(({ id, cells, content }) => (
        <li key={id} className={clsx('flex min-h-0 min-w-0', selectCellsClass(cells))}>
          {content}
        </li>
      ))}
    </ul>
  );
}
