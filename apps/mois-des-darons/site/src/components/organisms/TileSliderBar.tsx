/** @Feature boards */

import type { BoardData } from '../../lib/board-data/board-facts.core';
import { useBoardWording } from '../../lib/board-data/board-wording.hook';
import { SliderBar, type SliderPlace } from '../molecules/SliderBar';
import type { TileSlider } from './tile-slider.hook';

interface TileSliderBarProps {
  readonly place: SliderPlace;
  readonly slider: TileSlider;
  readonly data: BoardData;
}

// @FollowsBlueprint organism-presentational
export function TileSliderBar({ place, slider: { course, play }, data }: TileSliderBarProps) {
  const wording = useBoardWording(data);
  if (course === null) return null;
  return (
    <SliderBar
      place={place}
      label={wording.nameDimension(course.slider.dimension)}
      positionLabels={course.positions.map((position) =>
        wording.writePosition(course.slider, position),
      )}
      play={play}
    />
  );
}
