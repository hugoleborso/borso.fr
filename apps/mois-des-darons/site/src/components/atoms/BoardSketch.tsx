import { clsx } from 'clsx';

const CLASS_BY_TONE = {
  text: 'bg-ink',
  figure: 'bg-paper',
  chart: 'bg-brick',
  free: 'bg-butter-deep',
} as const;

const CLASS_BY_CELLS = {
  1: '',
  2: 'col-span-2',
  4: 'col-span-2 row-span-2 lg:-order-1',
} as const;

export interface SketchBlock {
  readonly id: string;
  readonly cells: keyof typeof CLASS_BY_CELLS;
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
      className="my-1.5 grid h-14 w-11 shrink-0 grid-flow-dense grid-cols-2 grid-rows-4 gap-0.5 bg-butter p-0.75 lg:h-11 lg:w-21 lg:grid-cols-4 lg:grid-rows-2"
    >
      {blocks.map(({ id, cells, tone }) => (
        <span key={id} className={clsx(CLASS_BY_CELLS[cells], CLASS_BY_TONE[tone])} />
      ))}
    </span>
  );
}
