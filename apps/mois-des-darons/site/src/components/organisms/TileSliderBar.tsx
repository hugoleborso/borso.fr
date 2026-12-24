/** @Feature boards */

import type { BoardData } from '../../lib/board-data/board-facts.core';
import { useBoardWording } from '../../lib/board-data/board-wording.hook';
import { SliderBar } from '../molecules/SliderBar';
import type { TileSlider } from './tile-slider.hook';

interface TileSliderBarProps {
  readonly slider: TileSlider;
  readonly data: BoardData;
}

// @FollowsBlueprint organism-presentational
export function TileSliderBar({ slider: { course, play }, data }: TileSliderBarProps) {
  const wording = useBoardWording(data);
  if (course === null) return null;
  return (
    <SliderBar
      label={wording.nameDimension(course.slider.dimension)}
      positionLabel={wording.writePosition(course.slider, course.positions[play.position] ?? '')}
      play={play}
    />
  );
}
