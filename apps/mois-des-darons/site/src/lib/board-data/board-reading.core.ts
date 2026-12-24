import type { BoardComponent, BoardFilter, Measure } from '@domain/board.types';
import type { BoardData } from './board-facts.core';
import { computeMeasure, type FactGroup, roundMeasure } from './board-measures.core';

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

// @FollowsBlueprint core-view-projection
export function selectFactGroup(
  { facts, members }: FactGroup,
  filters: readonly BoardFilter[],
): FactGroup {
  return {
    facts: facts.filter((fact) =>
      filters.every(({ dimension, values }) => values.includes(fact[dimension])),
    ),
    members: members.filter(({ id }) =>
      filters.every(({ dimension, values }) => dimension !== 'member' || values.includes(id)),
    ),
  };
}

export function readFigure(
  { measure, filters }: { readonly measure: Measure; readonly filters: readonly BoardFilter[] },
  data: BoardData,
): number | null {
  const value = computeMeasure(measure, selectFactGroup(data, filters));
  return value === null ? null : roundMeasure(measure, value);
}

export function readLight(light: LightComponent, data: BoardData): LightReading {
  const value = readFigure(light, data);
  return {
    value,
    isOn: value !== null && HOLDS_BY_COMPARISON[light.comparison](value, light.threshold),
  };
}
