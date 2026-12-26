/** @Feature boards */

import { clsx } from 'clsx';
import type { ComponentCells } from '@domain/board.types';
import type { BoardData } from '../../lib/board-data/board-facts.core';
import { useBoardWording } from '../../lib/board-data/board-wording.hook';
import { SteadyText } from '../atoms/SteadyText';
import type { TileSlider } from './tile-slider.hook';

interface TilePositionProps {
  readonly cells: ComponentCells;
  readonly slider: TileSlider;
  readonly data: BoardData;
}

// @FollowsBlueprint organism-presentational
export function TilePosition({ cells, slider: { course, play }, data }: TilePositionProps) {
  const { writePosition } = useBoardWording(data);
  if (course === null) return null;
  return (
    <span
      className={clsx(
        'hidden shrink-0 grid-cols-[minmax(0,max-content)] text-xs leading-[0.9375rem] text-ink-soft low-tile:grid lg:text-sm lg:leading-5',
        cells === 1 ? 'max-w-full' : 'max-w-2/5',
      )}
    >
      <SteadyText
        texts={course.positions.map((position) => writePosition(course.slider, position))}
        shown={play.position}
        className="truncate"
      />
    </span>
  );
}
