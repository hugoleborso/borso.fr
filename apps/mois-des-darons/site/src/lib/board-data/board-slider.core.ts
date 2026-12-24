import type { BoardComponent, BoardSlice } from '@domain/board.types';
import { listKeptValues, selectFactGroup } from './board-dimensions.core';
import type { BoardData } from './board-facts.core';
import type { FactGroup } from './board-measures.core';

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

export function selectOpeningPosition(component: BoardComponent, data: BoardData): number {
  return component.kind === 'text' ? 0 : selectLastPosition(component, data);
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
