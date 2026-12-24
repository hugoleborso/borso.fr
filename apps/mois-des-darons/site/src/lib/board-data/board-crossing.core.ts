import type { BoardComponent } from '@domain/board.types';
import { selectFactGroup } from './board-dimensions.core';
import type { BoardData } from './board-facts.core';
import { computeMeasure, roundMeasure } from './board-measures.core';
import { indexFactsBy, listAxisValues } from './board-series.core';
import {
  listSliderPositions,
  selectFactsAtPosition,
  selectReachedValues,
} from './board-slider.core';

type CrossingComponent = Extract<BoardComponent, { measure: unknown; x: unknown }>;
type CrossingAxis = 'x' | 'y';
type CrossedValues = readonly (readonly (number | null)[])[];

export interface CrossingFrame {
  readonly columns: readonly string[];
  readonly rows: readonly string[];
  readonly top: number;
}

function selectReached(
  component: CrossingComponent,
  axis: CrossingAxis,
  axisValues: readonly string[],
  data: BoardData,
  position: number,
): ReadonlySet<string> {
  const isMovedBySlider = component.slider?.dimension === component[axis];
  return new Set(isMovedBySlider ? selectReachedValues(component, data, position) : axisValues);
}

// @FollowsBlueprint core-view-projection
export function readCrossing(
  component: CrossingComponent,
  { columns, rows }: Pick<CrossingFrame, 'columns' | 'rows'>,
  data: BoardData,
  position: number,
): CrossedValues {
  const { x, y, measure } = component;
  const group = selectFactsAtPosition(component, data, position);
  const reachedColumns = selectReached(component, 'x', columns, data, position);
  const reachedRows = selectReached(component, 'y', rows, data, position);
  return rows.map((row) => {
    const { facts, members } = selectFactGroup(group, [{ dimension: y, values: [row] }]);
    const factsByColumn = indexFactsBy(x, facts);
    return columns.map((column) => {
      if (!reachedRows.has(row) || !reachedColumns.has(column)) return null;
      const value = computeMeasure(measure, {
        facts: factsByColumn.get(column) ?? [],
        members: x === 'member' ? members.filter(({ id }) => id === column) : members,
      });
      return value === null ? null : roundMeasure(measure, value);
    });
  });
}

export function composeCrossingFrame(component: CrossingComponent, data: BoardData): CrossingFrame {
  const columns = listAxisValues({ ...component, dimension: component.x }, data);
  const rows = listAxisValues({ ...component, dimension: component.y }, data);
  const positions = [0, ...listSliderPositions(component, data).keys()];
  const values = positions.flatMap((position) =>
    readCrossing(component, { columns, rows }, data, position).flat(),
  );
  return {
    columns,
    rows,
    top: values.reduce<number>((top, value) => Math.max(top, value ?? 0), 0),
  };
}
