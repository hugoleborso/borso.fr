import { type BoardComponent, type Dimension, TIME_DIMENSIONS } from '@domain/board.types';
import {
  type BoardSeries,
  type BoardShare,
  sortLargestFirst,
  type ValueGroup,
} from '../../lib/board-data/board-series.core';
import { describeShare } from '../../lib/board-data/board-wording.core';
import type { ChartSeries } from '../atoms/chart-drawing.types';
import type { LegendEntry } from '../atoms/chart-legend.utils';
import type { ChartShare } from '../atoms/shares-drawing.utils';

const ORDERED_DIMENSIONS = new Set<Dimension>(TIME_DIMENSIONS);

type ComponentOf<Kind> = Extract<BoardComponent, { kind: Kind }>;
type GroupNaming = (group: ValueGroup) => string;
type ColoredNaming = (color: Dimension, group: ValueGroup) => string;

// @FollowsBlueprint core-view-projection
export function hasOrderedCategories(dimension: Dimension): boolean {
  return ORDERED_DIMENSIONS.has(dimension);
}

export function listChartSeries(series: readonly BoardSeries[]): readonly ChartSeries[] {
  return series.map(({ group: { color }, values }) => ({ key: color, color, values }));
}

export function listChartShares(shares: readonly BoardShare[]): readonly ChartShare[] {
  return shares.map(({ group: { color }, value }) => ({ key: color, color, value }));
}

export function addUpShares(shares: readonly BoardShare[]): number {
  return shares.reduce((total, { value }) => total + value, 0);
}

interface WrittenGroup extends Pick<BoardSeries, 'group' | 'total' | 'drawnCount'> {
  readonly value: string | null;
}

function composeLegend(
  written: readonly WrittenGroup[],
  nameGroup: GroupNaming,
): readonly LegendEntry[] {
  return sortLargestFirst(written, ({ total }) => total).map(({ group, value, drawnCount }) => ({
    key: group.color,
    name: nameGroup(group),
    color: group.color,
    value,
    nameCount: drawnCount,
  }));
}

export function listBarsLegend(
  { color }: ComponentOf<'bars'>,
  series: readonly BoardSeries[],
  nameGroup: ColoredNaming,
): readonly LegendEntry[] {
  if (color === null) return [];
  return composeLegend(
    series.map((one) => ({ ...one, value: null })),
    (group) => nameGroup(color, group),
  );
}

export function listLinesLegend(
  { color, isCumulative }: ComponentOf<'line'>,
  series: readonly BoardSeries[],
  nameGroup: ColoredNaming,
  writeValue: (value: number) => string,
): readonly LegendEntry[] {
  if (color === null) return [];
  const writeReached = (values: BoardSeries['values']): string =>
    writeValue([...values].reverse().find((value) => value !== null) ?? 0);
  return composeLegend(
    series.map((one) => ({ ...one, value: isCumulative ? writeReached(one.values) : null })),
    (group) => nameGroup(color, group),
  );
}

export function listSharesLegend(
  shares: readonly BoardShare[],
  nameGroup: GroupNaming,
): readonly LegendEntry[] {
  const total = addUpShares(shares);
  if (total === 0) return [];
  return composeLegend(
    shares.map(({ value, ...share }) => ({
      ...share,
      total: value,
      value: describeShare(value, total),
    })),
    nameGroup,
  );
}
