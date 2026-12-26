import {
  type BoardComponent,
  type BoardSlice,
  type BoardSlider,
  type Dimension,
  TIME_DIMENSIONS,
} from '@domain/board.types';
import { listKeptValues, selectFactGroup } from './board-dimensions.core';
import type { BoardData } from './board-facts.core';
import type { FactGroup } from './board-measures.core';

const TIME = new Set<Dimension>(TIME_DIMENSIONS);
const WHOLE_PLAY_MILLISECONDS = 8000;
const SHORTEST_STEP_MILLISECONDS = 250;
const TIME_TO_READ_A_NAME_MILLISECONDS = 1000;
const FEWEST_POSITIONS_TO_SLIDE = 2;

export interface SliderCourse {
  readonly slider: BoardSlider;
  readonly positions: readonly string[];
  readonly stepMilliseconds: number;
}

// @FollowsBlueprint core-view-projection
export function listSliderPositions(
  { slider, filters }: BoardSlice,
  data: BoardData,
): readonly string[] {
  return slider === null ? [] : listKeptValues(slider.dimension, data, filters);
}

export function selectLastPosition(slice: BoardSlice, data: BoardData): number {
  return Math.max(0, listSliderPositions(slice, data).length - 1);
}

function selectPlayStep(dimension: Dimension, positionCount: number): number {
  if (!TIME.has(dimension)) return TIME_TO_READ_A_NAME_MILLISECONDS;
  return Math.min(
    TIME_TO_READ_A_NAME_MILLISECONDS,
    Math.max(SHORTEST_STEP_MILLISECONDS, WHOLE_PLAY_MILLISECONDS / positionCount),
  );
}

export function composeSliderCourse(
  component: BoardComponent,
  data: BoardData,
): SliderCourse | null {
  // Stryker disable next-line ConditionalExpression: equivalent mutant, without a slider there is no position, and the next line answers the same.
  if (component.kind === 'text' || component.slider === null) return null;
  const positions = listSliderPositions(component, data);
  if (positions.length < FEWEST_POSITIONS_TO_SLIDE) return null;
  return {
    slider: component.slider,
    positions,
    stepMilliseconds: selectPlayStep(component.slider.dimension, positions.length),
  };
}

export function composeCourseKey(component: BoardComponent): string {
  if (component.kind === 'text' || component.slider === null) return '';
  const { dimension } = component.slider;
  const kept = component.filters.find((filter) => filter.dimension === dimension)?.values ?? [];
  return [dimension, ...kept].join(' ');
}

export function selectReachedValues(
  slice: BoardSlice,
  data: BoardData,
  position: number,
): readonly string[] {
  const firstReached = slice.slider?.mode === 'until' ? 0 : position;
  return listSliderPositions(slice, data).slice(firstReached, position + 1);
}

export function selectFactsAtPosition(
  slice: BoardSlice,
  data: BoardData,
  position: number,
): FactGroup {
  const group = selectFactGroup(data, slice.filters);
  if (slice.slider === null) return group;
  const values = selectReachedValues(slice, data, position);
  return selectFactGroup(group, [{ dimension: slice.slider.dimension, values }]);
}
