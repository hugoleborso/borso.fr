import { type BoardComponent, type Dimension, TIME_DIMENSIONS } from '@domain/board.types';
import type { BoardSeries, BoardShare, ValueGroup } from '../../lib/board-data/board-series.core';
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

interface WrittenGroup extends Pick<BoardSeries, 'group' | 'drawnCount'> {
  readonly rank: number;
  readonly value: string | null;
}

function composeLegend(
  written: readonly WrittenGroup[],
  nameGroup: GroupNaming,
): readonly LegendEntry[] {
  const byRank = written.toSorted((left, right) => right.rank - left.rank);
  return [
    ...byRank.filter(({ group }) => group.color !== 'other'),
    ...byRank.filter(({ group }) => group.color === 'other'),
  ].map(({ group, value, drawnCount }) => ({
    key: group.color,
    name: nameGroup(group),
    color: group.color,
    value,
    nameCount: drawnCount,
  }));
}

function listHeaviestFirst(
  series: readonly BoardSeries[],
  nameGroup: GroupNaming,
): readonly LegendEntry[] {
  return composeLegend(
    series.map(({ group, drawnCount }) => ({
      group,
      drawnCount,
      rank: group.weight,
      value: null,
    })),
    nameGroup,
  );
}

export function listBarsLegend(
  { color }: ComponentOf<'bars'>,
  series: readonly BoardSeries[],
  nameGroup: ColoredNaming,
): readonly LegendEntry[] {
  return color === null ? [] : listHeaviestFirst(series, (group) => nameGroup(color, group));
}

export function listLinesLegend(
  { color, isCumulative }: ComponentOf<'line'>,
  series: readonly BoardSeries[],
  nameGroup: ColoredNaming,
  writeValue: (value: number) => string,
): readonly LegendEntry[] {
  if (color === null) return [];
  const nameColored = (group: ValueGroup) => nameGroup(color, group);
  if (!isCumulative) {
    return listHeaviestFirst(series, nameColored);
  }
  const written = series.map(({ group, drawnCount, values }) => {
    const reached = values.findLast((value) => value !== null) ?? 0;
    return { group, drawnCount, rank: reached, value: writeValue(reached) };
  });
  return composeLegend(written, nameColored);
}

export function listSharesLegend(
  shares: readonly BoardShare[],
  nameGroup: GroupNaming,
): readonly LegendEntry[] {
  const total = addUpShares(shares);
  const written = shares.map(({ group, value, drawnCount }) => ({
    group,
    drawnCount,
    rank: group.weight,
    value: describeShare(value, total),
  }));
  return composeLegend(written, nameGroup);
}
