import {
  ADDITIVE_MEASURES,
  type BarsComponent,
  type BoardComponent,
  type BoardFilter,
  type BoardSlice,
  COMPONENT_CELLS,
  type ComponentCells,
  type Dimension,
  type Measure,
  TIME_DIMENSIONS,
} from './board.types';
import { COMPETITION_ENDS_AT, COMPETITION_STARTS_AT } from './competition-phase.core';
import { listDaysThrough, selectParisDay } from './paris-calendar.core';
import { TASK_LIMITS } from './task-limit.core';

const DAYS_PER_WEEK = 7;
const HOURS_PER_DAY = 24;
const LAST_INSTANT = new Date(COMPETITION_ENDS_AT.getTime() - 1);

const WIDE_SIZES = COMPONENT_CELLS.filter((cells) => cells > 1);

const SIZES_BY_KIND: Readonly<Record<BoardComponent['kind'], readonly ComponentCells[]>> = {
  text: COMPONENT_CELLS,
  number: COMPONENT_CELLS,
  light: COMPONENT_CELLS,
  shares: COMPONENT_CELLS,
  bars: WIDE_SIZES,
  line: WIDE_SIZES,
  bubbles: WIDE_SIZES,
  heat: WIDE_SIZES,
  'bars-3d': WIDE_SIZES,
};

export const CLOSED_DIMENSION_VALUES = {
  day: listDaysThrough(selectParisDay(COMPETITION_STARTS_AT), selectParisDay(LAST_INSTANT)),
  weekday: Array.from({ length: DAYS_PER_WEEK }, (_, index) => String(index + 1)),
  hour: Array.from({ length: HOURS_PER_DAY }, (_, index) => String(index)),
  limit: TASK_LIMITS,
  proof: ['with', 'without'],
} as const satisfies Readonly<Partial<Record<Dimension, readonly string[]>>>;

const VALUES_BY_DIMENSION: Readonly<Record<Dimension, readonly string[] | 'identifiers'>> = {
  ...CLOSED_DIMENSION_VALUES,
  member: 'identifiers',
  task: 'identifiers',
  proposer: 'identifiers',
};

const DIMENSIONS_WITH_TOO_MANY_VALUES_TO_COLOR = new Set<Dimension | null>(['day', 'hour']);
const DIMENSIONS_A_SLIDER_ACCUMULATES = new Set<Dimension>(['day', 'hour']);
const ACCUMULATED_DIMENSIONS = new Set<Dimension>(TIME_DIMENSIONS);
const STACKED_MEASURES = new Set<Measure>(ADDITIVE_MEASURES);

function hasNoDuplicate(values: readonly string[]): boolean {
  return new Set(values).size === values.length;
}

function isFilterAllowed({ dimension, values }: BoardFilter): boolean {
  const known = VALUES_BY_DIMENSION[dimension];
  const isEachValueKnown =
    known === 'identifiers' || values.every((filtered) => known.includes(filtered));
  return isEachValueKnown && hasNoDuplicate(values);
}

function isSliceAllowed({ filters, slider }: BoardSlice): boolean {
  const isSliderAllowed = slider?.mode !== 'until' || canSliderAccumulate(slider.dimension);
  return (
    isSliderAllowed &&
    hasNoDuplicate(filters.map((filter) => filter.dimension)) &&
    filters.every(isFilterAllowed)
  );
}

export function canTakeCells(kind: BoardComponent['kind'], cells: ComponentCells): boolean {
  return SIZES_BY_KIND[kind].includes(cells);
}

export function canSliderAccumulate(dimension: Dimension): boolean {
  return DIMENSIONS_A_SLIDER_ACCUMULATES.has(dimension);
}

export function isColorAllowed(color: Dimension | null, axis: Dimension): boolean {
  return color !== axis && !DIMENSIONS_WITH_TOO_MANY_VALUES_TO_COLOR.has(color);
}

function areBarsAllowed({ x, y, color, isCumulative }: BarsComponent): boolean {
  const canStack = color === null || STACKED_MEASURES.has(y);
  const canAccumulate = !isCumulative || ACCUMULATED_DIMENSIONS.has(x);
  return canStack && canAccumulate && isColorAllowed(color, x);
}

function areAxesAllowed(component: BoardComponent): boolean {
  if (component.kind === 'bars') return areBarsAllowed(component);
  if (component.kind === 'line') return isColorAllowed(component.color, component.x);
  if (component.kind === 'heat' || component.kind === 'bars-3d') return component.x !== component.y;
  return true;
}

// @FollowsBlueprint core-decision
export function isBoardComponentAllowed(component: BoardComponent): boolean {
  return (
    canTakeCells(component.kind, component.cells) &&
    areAxesAllowed(component) &&
    (component.kind === 'text' || isSliceAllowed(component))
  );
}
