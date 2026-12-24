import type { BoardComponent } from '@domain/board.types';
import { useDeferredValue } from 'react';
import type { BoardData } from '../../lib/board-data/board-facts.core';
import { composeSliderCourse, type SliderCourse } from '../../lib/board-data/board-slider.core';
import { type SliderPlay, useSliderPlay } from '../molecules/slider-play.hook';

export interface TileSlider {
  readonly course: SliderCourse | null;
  readonly play: SliderPlay;
  readonly drawnPosition: number;
}

// @FollowsBlueprint hook-stateful-helper
export function useTileSlider(component: BoardComponent, data: BoardData): TileSlider {
  const course = composeSliderCourse(component, data);
  const play = useSliderPlay(course?.positions.length ?? 0, course?.stepMilliseconds ?? 0);
  return { course, play, drawnPosition: useDeferredValue(play.position) };
}
