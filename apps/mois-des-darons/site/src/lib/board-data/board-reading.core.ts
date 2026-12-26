import type { BoardComponent, BoardSlice, Measure } from '@domain/board.types';
import type { BoardData } from './board-facts.core';
import { readMeasure } from './board-measures.core';
import { selectFactsAtPosition, selectLastPosition } from './board-slider.core';

export type LightComponent = Extract<BoardComponent, { kind: 'light' }>;

export interface LightReading {
  readonly value: number | null;
  readonly isOn: boolean;
}

const HOLDS_BY_COMPARISON: Readonly<
  Record<LightComponent['comparison'], (value: number, threshold: number) => boolean>
> = {
  '>=': (value, threshold) => value >= threshold,
  '<=': (value, threshold) => value <= threshold,
  '=': (value, threshold) => value === threshold,
};

interface FigureRequest extends BoardSlice {
  readonly measure: Measure;
}

// @FollowsBlueprint core-view-projection
export function readFigure(
  { measure, ...slice }: FigureRequest,
  data: BoardData,
  position: number = selectLastPosition(slice, data),
): number | null {
  return readMeasure(measure, selectFactsAtPosition(slice, data, position));
}

export function readLight(light: LightComponent, data: BoardData, position?: number): LightReading {
  const value = readFigure(light, data, position);
  return {
    value,
    isOn: value !== null && HOLDS_BY_COMPARISON[light.comparison](value, light.threshold),
  };
}
