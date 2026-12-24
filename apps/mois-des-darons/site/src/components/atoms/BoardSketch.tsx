import type { ComponentCells } from '@domain/board.types';
import { clsx } from 'clsx';
import { selectCellsClass } from './board-cells.core';

const CLASS_BY_TONE = {
  text: 'bg-ink',
  figure: 'bg-paper',
  chart: 'bg-brick',
  free: 'bg-butter-deep',
} as const;

export interface SketchBlock {
  readonly id: string;
  readonly cells: ComponentCells;
  readonly tone: keyof typeof CLASS_BY_TONE;
}

interface BoardSketchProps {
  readonly blocks: readonly SketchBlock[];
}

// @FollowsBlueprint atom-plain
export function BoardSketch({ blocks }: BoardSketchProps) {
  return (
    <span
      aria-hidden="true"
      className="surface-cream my-1.5 grid h-14 w-11 shrink-0 grid-flow-dense grid-cols-2 grid-rows-4 gap-0.5 bg-butter p-0.75 wide-board:h-11 wide-board:w-21 wide-board:grid-cols-4 wide-board:grid-rows-2"
    >
      {blocks.map(({ id, cells, tone }) => (
        <span key={id} className={clsx(selectCellsClass(cells), CLASS_BY_TONE[tone])} />
      ))}
    </span>
  );
}
