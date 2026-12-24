import {
  type BoardComponent,
  type BoardSlice,
  type Dimension,
  type Measure,
  TIME_DIMENSIONS,
} from '@domain/board.types';
import { SERIES_COLORS, type SeriesColor } from '../series-color.types';
import { listDimensionValues, listKeptValues, selectFactGroup } from './board-dimensions.core';
import type { BoardData, BoardFact } from './board-facts.core';
import { computeMeasure, computeTotal, type FactGroup, readMeasure } from './board-measures.core';
import {
  selectFactsAtPosition,
  selectLastPosition,
  selectReachedValues,
} from './board-slider.core';

const NAMED_BESIDE_THE_OTHERS = SERIES_COLORS.length - 1;
const LIGHTEST = 0;
const ORDERED_DIMENSIONS = new Set<Dimension>(TIME_DIMENSIONS);

type SharesComponent = Extract<BoardComponent, { kind: 'shares' }>;
type SeriesComponent = Extract<BoardComponent, { kind: 'bars' | 'line' }>;

export interface ValueGroup {
  readonly color: SeriesColor;
  readonly values: readonly string[];
  readonly weight: number;
}

export interface BoardSeries {
  readonly group: ValueGroup;
  readonly values: readonly (number | null)[];
  readonly total: number | null;
  readonly drawnCount: number;
}

export interface SeriesFrame {
  readonly categories: readonly string[];
  readonly groups: readonly ValueGroup[];
  readonly top: number;
  readonly seriesByPosition: readonly (readonly BoardSeries[])[];
}

export interface BoardShare {
  readonly group: ValueGroup;
  readonly value: number;
  readonly drawnCount: number;
}

export interface SharesFrame {
  readonly groups: readonly ValueGroup[];
  readonly sharesByPosition: readonly (readonly BoardShare[])[];
}

export type ChartAbsence = 'no-success' | 'no-goal';

interface WeighedValue {
  readonly value: string;
  readonly weight: number;
  readonly hasFacts: boolean;
}

interface Weighing extends BoardSlice {
  readonly dimension: Dimension;
  readonly measure: Measure;
}

function weighValues(
  { dimension, measure, filters }: Weighing,
  data: BoardData,
): readonly WeighedValue[] {
  const whole = selectFactGroup(data, filters);
  return listKeptValues(dimension, data, filters).flatMap((value) => {
    const group = selectFactGroup(whole, [{ dimension, values: [value] }]);
    const weight = computeMeasure(measure, group);
    return weight === null ? [] : [{ value, weight, hasFacts: group.facts.length > 0 }];
  });
}

export function compareLargestFirst(left: number | null, right: number | null): number {
  if (left === right) return 0;
  return (right ?? Number.NEGATIVE_INFINITY) - (left ?? Number.NEGATIVE_INFINITY);
}

export function sortLargestFirst<Item extends { readonly group: ValueGroup }>(
  items: readonly Item[],
  readValue: (item: Item) => number | null,
): readonly Item[] {
  const rankGroup = ({ group }: Item): number => Number(group.color === 'other');
  return items.toSorted(
    (left, right) =>
      rankGroup(left) - rankGroup(right) ||
      compareLargestFirst(readValue(left), readValue(right)) ||
      right.group.weight - left.group.weight,
  );
}

function sortHeaviestFirst(weighed: readonly WeighedValue[]): readonly WeighedValue[] {
  return weighed.toSorted((left, right) => right.weight - left.weight);
}

function groupValues(
  weighing: Weighing,
  data: BoardData,
  isKept: (weighed: WeighedValue) => boolean,
): readonly ValueGroup[] {
  const { dimension } = weighing;
  const weighed = weighValues(weighing, data).filter(isKept);
  const everyValue = listDimensionValues(dimension, data);
  const isEachColored = weighed.length <= SERIES_COLORS.length;
  const heaviest = new Set(
    sortHeaviestFirst(weighed)
      .slice(0, isEachColored ? SERIES_COLORS.length : NAMED_BESIDE_THE_OTHERS)
      .map(({ value }) => value),
  );
  const named = weighed.filter(({ value }) => heaviest.has(value));
  const colored =
    everyValue.length <= SERIES_COLORS.length ? everyValue : named.map(({ value }) => value);
  const groups = SERIES_COLORS.flatMap((color, rank) =>
    named
      .filter(({ value }) => value === colored[rank])
      .map(({ value, weight }) => ({ color, values: [value], weight })),
  );
  if (isEachColored) return groups;
  const values = weighed.map(({ value }) => value).filter((value) => !heaviest.has(value));
  return [...groups, { color: 'other', values, weight: LIGHTEST }];
}

function listSeriesGroups(component: SeriesComponent, data: BoardData): readonly ValueGroup[] {
  const { kind, color, y: measure, filters } = component;
  if (color !== null) {
    return groupValues(
      { ...component, dimension: color, measure },
      data,
      ({ hasFacts }) => kind === 'line' || hasFacts,
    );
  }
  const weight = computeMeasure(measure, selectFactGroup(data, filters));
  return weight === null ? [] : [{ color: '1', values: [], weight }];
}

export function listAxisValues(weighing: Weighing, data: BoardData): readonly string[] {
  const weighed = weighValues(weighing, data);
  return (ORDERED_DIMENSIONS.has(weighing.dimension) ? weighed : sortHeaviestFirst(weighed)).map(
    ({ value }) => value,
  );
}

export function indexFactsBy(
  dimension: Dimension,
  facts: readonly BoardFact[],
): ReadonlyMap<string, readonly BoardFact[]> {
  const factsByValue = new Map<string, BoardFact[]>();
  for (const fact of facts) {
    const sharing = factsByValue.get(fact[dimension]);
    if (sharing === undefined) factsByValue.set(fact[dimension], [fact]);
    else sharing.push(fact);
  }
  return factsByValue;
}

function readValues(
  { x, y, isCumulative }: SeriesComponent,
  { facts, members }: FactGroup,
  categories: readonly string[],
): readonly (number | null)[] {
  const factsByCategory = indexFactsBy(x, facts);
  return categories.map((category, index) => {
    const counted = isCumulative ? categories.slice(0, index + 1) : [category];
    return readMeasure(y, {
      facts: counted.flatMap((one) => factsByCategory.get(one) ?? []),
      members: x === 'member' ? members.filter(({ id }) => id === category) : members,
    });
  });
}

// @FollowsBlueprint core-view-projection
export function readSeries(
  component: SeriesComponent,
  { categories, groups }: Pick<SeriesFrame, 'categories' | 'groups'>,
  data: BoardData,
  position: number,
): readonly BoardSeries[] {
  const { kind, x, y, color, slider } = component;
  const facts = selectFactsAtPosition(component, data, position);
  const reached = slider?.dimension === x ? selectReachedValues(component, data, position) : null;
  return groups.map((group) => {
    const colored =
      color === null ? facts : selectFactGroup(facts, [{ dimension: color, values: group.values }]);
    const values = readValues(component, colored, categories);
    return {
      group,
      values: values.map((value, index) =>
        reached === null || reached.some((category) => category === categories[index])
          ? value
          : null,
      ),
      total: readMeasure(y, colored),
      drawnCount:
        kind === 'line' || color === null
          ? group.values.length
          : indexFactsBy(color, colored.facts).size,
    };
  });
}

export function readEachPosition<Reading>(
  slice: BoardSlice,
  data: BoardData,
  read: (position: number) => Reading,
): readonly Reading[] {
  const lastPosition = selectLastPosition(slice, data);
  return Array.from({ length: lastPosition + 1 }, (_, position) => read(position));
}

function selectHighest(component: SeriesComponent, series: readonly BoardSeries[]): number {
  const [first] = series;
  if (first === undefined) return 0;
  const heights = first.values.map((_, index) => {
    const values = series.map((one) => one.values[index] ?? 0);
    return component.kind === 'bars'
      ? values.reduce((total, value) => total + value, 0)
      : Math.max(...values);
  });
  return Math.max(0, ...heights);
}

export function composeSeriesFrame(component: SeriesComponent, data: BoardData): SeriesFrame {
  const groups = listSeriesGroups(component, data);
  const { x: dimension, y: measure } = component;
  const categories = listAxisValues({ ...component, dimension, measure }, data);
  const seriesByPosition = readEachPosition(component, data, (position) =>
    readSeries(component, { categories, groups }, data, position),
  );
  const top = Math.max(...seriesByPosition.map((series) => selectHighest(component, series)));
  return { categories, groups, top, seriesByPosition };
}

export function listShareGroups(
  component: SharesComponent,
  data: BoardData,
): readonly ValueGroup[] {
  return groupValues({ ...component, dimension: component.by }, data, ({ hasFacts }) => hasFacts);
}

export function readShares(
  component: SharesComponent,
  groups: readonly ValueGroup[],
  data: BoardData,
  position: number,
): readonly BoardShare[] {
  const facts = selectFactsAtPosition(component, data, position);
  return groups.map((group) => {
    const own = selectFactGroup(facts, [{ dimension: component.by, values: group.values }]);
    return {
      group,
      value: computeTotal(component.measure, own),
      drawnCount: indexFactsBy(component.by, own.facts).size,
    };
  });
}

export function composeSharesFrame(component: SharesComponent, data: BoardData): SharesFrame {
  const groups = listShareGroups(component, data);
  const sharesByPosition = readEachPosition(component, data, (position) =>
    readShares(component, groups, data, position),
  );
  return { groups, sharesByPosition };
}

export function selectChartAbsence(
  component: BoardSlice,
  drawn: readonly unknown[],
  data: BoardData,
): ChartAbsence | null {
  if (selectFactGroup(data, component.filters).facts.length === 0) return 'no-success';
  return drawn.length === 0 ? 'no-goal' : null;
}
