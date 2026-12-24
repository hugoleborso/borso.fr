import type { BoardComponent } from '@domain/board.types';
import { listKeptValues, selectFactGroup } from './board-dimensions.core';
import type { BoardData } from './board-facts.core';
import { computeMeasure, type FactGroup, roundMeasure } from './board-measures.core';
import { listSliderPositions, selectFactsAtPosition } from './board-slider.core';

type BubblesComponent = Extract<BoardComponent, { kind: 'bubbles' }>;

interface BubbleReading {
  readonly x: number;
  readonly y: number;
  readonly size: number;
}

export interface BoardBubble extends BubbleReading {
  readonly value: string;
}

export interface BubblesFrame {
  readonly values: readonly string[];
  readonly top: BubbleReading;
}

function readBubble(
  { by, x, y, size }: BubblesComponent,
  group: FactGroup,
  value: string,
): BoardBubble | null {
  const own = selectFactGroup(group, [{ dimension: by, values: [value] }]);
  const across = computeMeasure(x, own);
  const upward = computeMeasure(y, own);
  const area = computeMeasure(size, own);
  if (own.facts.length === 0 || across === null || upward === null || area === null) return null;
  return {
    value,
    x: roundMeasure(x, across),
    y: roundMeasure(y, upward),
    size: roundMeasure(size, area),
  };
}

// @FollowsBlueprint core-view-projection
export function readBubbles(
  component: BubblesComponent,
  { values }: Pick<BubblesFrame, 'values'>,
  data: BoardData,
  position: number,
): readonly BoardBubble[] {
  const group = selectFactsAtPosition(component, data, position);
  return values.flatMap((value) => readBubble(component, group, value) ?? []);
}

export function composeBubblesFrame(component: BubblesComponent, data: BoardData): BubblesFrame {
  const whole = selectFactGroup(data, component.filters);
  const values = listKeptValues(component.by, data, component.filters).filter(
    (value) => readBubble(component, whole, value) !== null,
  );
  const positions = [0, ...listSliderPositions(component, data).keys()];
  const bubbles = positions.flatMap((position) =>
    readBubbles(component, { values }, data, position),
  );
  const selectTop = (measure: keyof BubbleReading): number =>
    Math.max(0, ...bubbles.map((bubble) => bubble[measure]));
  return { values, top: { x: selectTop('x'), y: selectTop('y'), size: selectTop('size') } };
}
